import type {
  RealtimeChannel,
  RealtimePostgresChangesPayload,
  SupabaseClient,
} from "@supabase/supabase-js";
import { realtimeDevLog } from "@/lib/realtime/dev-log";
export type BrowserSupabaseClient = SupabaseClient;
export type Row = Record<string, unknown>;
export type ChangeHandler = (row: Row, oldRow?: Row) => void;
export type BindingConfig = {
  event: "INSERT" | "UPDATE" | "DELETE" | "*";
  table: string;
  filter?: string;
  handler: (payload: RealtimePostgresChangesPayload<Row>) => void;
};
export type RealtimeReadyCallback = () => void | Promise<void>;
type PoolSubscriber = {
  bindings: BindingConfig[];
  onStatus?: (state: string) => void;
  onReady?: RealtimeReadyCallback;
};
type ChannelLifecycleState = "active" | "closing" | "closed";
type ChannelLifecycle = {
  poolGeneration: number;
  state: ChannelLifecycleState;
  removalStarted: boolean;
  recoveryScheduled: boolean;
};
type ChannelPool = {
  instanceId: symbol;
  subscribers: Map<symbol, PoolSubscriber>;
  channel: RealtimeChannel | null;
  status: "idle" | "waiting_auth" | "joining" | "subscribed" | "error";
  disposed: boolean;
  retryCount: number;
  flushScheduled: boolean;
  disposeScheduled: boolean;
  attachInFlight: boolean;
  generation: number;
  readyGeneration: number;
  bindingSignature: string;
  retryScheduled: boolean;
  disposalEpoch: number;
};
const RETRYABLE_STATUSES = new Set(["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"]);
const MAX_RETRIES = 3;
const channelLifecycles = new WeakMap<RealtimeChannel, ChannelLifecycle>();
let authListenerInstalled = false;
function bindingSignature(bindings: BindingConfig[]): string {
  return bindings
    .map((b) => `${b.event}:${b.table}:${b.filter ?? ""}`)
    .sort()
    .join("|");
}
function collectBindings(pool: ChannelPool): BindingConfig[] {
  const merged: BindingConfig[] = [];
  for (const sub of pool.subscribers.values()) {
    merged.push(...sub.bindings);
  }
  return merged;
}
function getChannelLifecycle(channel: RealtimeChannel): ChannelLifecycle | undefined {
  return channelLifecycles.get(channel);
}
function initChannelLifecycle(channel: RealtimeChannel, poolGeneration: number) {
  channelLifecycles.set(channel, {
    poolGeneration,
    state: "active",
    removalStarted: false,
    recoveryScheduled: false,
  });
}
function detachActiveChannel(pool: ChannelPool, channel: RealtimeChannel) {
  if (pool.channel === channel) {
    pool.channel = null;
  }
}
function markChannelClosing(channel: RealtimeChannel) {
  const lifecycle = channelLifecycles.get(channel);
  if (lifecycle) {
    lifecycle.state = "closing";
    lifecycle.removalStarted = true;
  }
}
function markChannelClosed(channel: RealtimeChannel) {
  const lifecycle = channelLifecycles.get(channel);
  if (lifecycle) {
    lifecycle.state = "closed";
    lifecycle.removalStarted = true;
    lifecycle.recoveryScheduled = false;
  }
}
function isIntentionalOrClosing(channel: RealtimeChannel): boolean {
  const lifecycle = channelLifecycles.get(channel);
  if (!lifecycle) return false;
  return lifecycle.removalStarted || lifecycle.state === "closing" || lifecycle.state === "closed";
}
async function removeChannelSafe(
  supabase: BrowserSupabaseClient,
  pool: ChannelPool,
  channel: RealtimeChannel | null | undefined
): Promise<void> {
  if (!channel) return;
  const lifecycle = getChannelLifecycle(channel);
  if (lifecycle?.removalStarted) return;
  markChannelClosing(channel);
  detachActiveChannel(pool, channel);
  try {
    await supabase.removeChannel(channel);
  } catch {
    /* removeChannel errors are non-fatal */
  } finally {
    markChannelClosed(channel);
  }
}
function notifyReady(pool: ChannelPool, channelKey: string, generation: number) {
  if (pool.readyGeneration === generation) return;
  pool.readyGeneration = generation;
  realtimeDevLog("pool ready", { channelKey, generation });
  for (const sub of pool.subscribers.values()) {
    try {
      void sub.onReady?.();
    } catch {
      /* subscriber reconcile errors are non-fatal */
    }
  }
}
function scheduleRecoverFromFailure(
  supabase: BrowserSupabaseClient,
  channelKey: string,
  pool: ChannelPool,
  generation: number,
  status: string,
  channel: RealtimeChannel
) {
  if (pool.retryScheduled || pool.disposed || generation !== pool.generation) return;
  const lifecycle = getChannelLifecycle(channel);
  if (lifecycle?.recoveryScheduled || lifecycle?.removalStarted) return;
  if (lifecycle) lifecycle.recoveryScheduled = true;
  pool.retryScheduled = true;
  queueMicrotask(() => {
    pool.retryScheduled = false;
    const currentLifecycle = getChannelLifecycle(channel);
    if (currentLifecycle) currentLifecycle.recoveryScheduled = false;
    if (pool.disposed || generation !== pool.generation) return;
    if (isIntentionalOrClosing(channel)) return;
    if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
      void removeChannelSafe(supabase, pool, channel);
    } else if (status === "CLOSED") {
      detachActiveChannel(pool, channel);
      markChannelClosed(channel);
    }
    if (pool.subscribers.size === 0 || pool.disposed) return;
    if (pool.retryCount >= MAX_RETRIES) return;
    pool.retryCount += 1;
    realtimeDevLog("pool retry", {
      channelKey,
      retryCount: pool.retryCount,
      status,
    });
    attachPool(supabase, channelKey, pool);
  });
}
async function applyRealtimeAuth(supabase: BrowserSupabaseClient): Promise<boolean> {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  const token = session?.access_token;
  if (!token) return false;
  const realtime = supabase.realtime as {
    setAuth?: (token: string | null) => void;
  };
  if (typeof realtime.setAuth === "function") {
    realtime.setAuth(token);
  }
  return true;
}
function attachPool(
  supabase: BrowserSupabaseClient,
  channelKey: string,
  pool: ChannelPool
) {
  if (pool.disposed || pool.subscribers.size === 0) return;
  const bindings = collectBindings(pool);
  if (bindings.length === 0) return;
  const signature = bindingSignature(bindings);
  if (
    pool.channel &&
    pool.status === "subscribed" &&
    signature === pool.bindingSignature
  ) {
    return;
  }
  void (async () => {
    if (pool.attachInFlight) return;
    pool.attachInFlight = true;
    try {
      const authed = await applyRealtimeAuth(supabase);
      if (!authed) {
        pool.status = "waiting_auth";
        realtimeDevLog("pool waiting for auth", { channelKey });
        return;
      }
      if (pool.disposed || pool.subscribers.size === 0) return;
      const currentBindings = collectBindings(pool);
      const currentSignature = bindingSignature(currentBindings);
      if (
        pool.channel &&
        pool.status === "subscribed" &&
        currentSignature === pool.bindingSignature
      ) {
        return;
      }
      const generation = ++pool.generation;
      pool.bindingSignature = currentSignature;
      pool.status = "joining";
      if (pool.channel) {
        await removeChannelSafe(supabase, pool, pool.channel);
      }
      const topic =
        pool.retryCount > 0 ? `${channelKey}-r${pool.retryCount}` : channelKey;
      let next: RealtimeChannel = supabase.channel(topic);
      for (const b of currentBindings) {
        next = next.on(
          "postgres_changes",
          {
            event: b.event,
            schema: "public",
            table: b.table,
            filter: b.filter,
          },
          b.handler
        );
      }
      pool.channel = next;
      initChannelLifecycle(next, generation);
      realtimeDevLog("pool attach", { channelKey, generation, topic });
      next.subscribe((status) => {
        if (generation !== pool.generation || pool.disposed) return;
        if (status === "CLOSED" && isIntentionalOrClosing(next)) return;
        if (status === "CLOSED" && pool.channel !== next) return;
        for (const sub of pool.subscribers.values()) {
          sub.onStatus?.(status);
        }
        if (status === "SUBSCRIBED") {
          pool.status = "subscribed";
          pool.retryScheduled = false;
          notifyReady(pool, channelKey, generation);
          return;
        }
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          pool.status = "error";
        }
        if (!RETRYABLE_STATUSES.has(status) || pool.disposed) return;
        if (pool.subscribers.size === 0) return;
        scheduleRecoverFromFailure(
          supabase,
          channelKey,
          pool,
          generation,
          status,
          next
        );
      });
    } finally {
      pool.attachInFlight = false;
    }
  })();
}
function scheduleFlush(
  supabase: BrowserSupabaseClient,
  channelKey: string,
  pool: ChannelPool
) {
  if (pool.flushScheduled || pool.disposed) return;
  pool.flushScheduled = true;
  queueMicrotask(() => {
    pool.flushScheduled = false;
    if (pool.disposed || pool.subscribers.size === 0) return;
    attachPool(supabase, channelKey, pool);
  });
}
function disposePool(
  supabase: BrowserSupabaseClient,
  channelKey: string,
  pool: ChannelPool,
  pools: Map<string, ChannelPool>
) {
  if (pools.get(channelKey) !== pool) return;
  pool.disposed = true;
  pool.generation += 1;
  pool.retryScheduled = false;
  const channel = pool.channel;
  pool.channel = null;
  pool.status = "idle";
  if (pools.get(channelKey) === pool) {
    pools.delete(channelKey);
  }
  if (channel) {
    void removeChannelSafe(supabase, pool, channel);
  }
  realtimeDevLog("pool disposed", { channelKey });
}
function scheduleDeferredDispose(
  supabase: BrowserSupabaseClient,
  channelKey: string,
  pool: ChannelPool,
  pools: Map<string, ChannelPool>
) {
  if (pool.disposeScheduled) return;
  pool.disposeScheduled = true;
  const poolRef = pool;
  const instanceId = pool.instanceId;
  const disposalEpoch = pool.disposalEpoch;
  queueMicrotask(() => {
    poolRef.disposeScheduled = false;
    if (poolRef.disposalEpoch !== disposalEpoch) return;
    if (poolRef.instanceId !== instanceId) return;
    if (pools.get(channelKey) !== poolRef) return;
    if (poolRef.subscribers.size > 0) return;
    if (poolRef.disposed) return;
    disposePool(supabase, channelKey, poolRef, pools);
  });
}
export type RealtimePoolManager = {
  subscribe: (
    channelKey: string,
    bindings: BindingConfig[],
    options?: {
      onStatus?: (state: string) => void;
      onReady?: RealtimeReadyCallback;
    }
  ) => () => void;
  refreshAll: () => void;
  disposeAll: () => void;
};
export function createRealtimePoolManager(
  getSupabase: () => BrowserSupabaseClient
): RealtimePoolManager {
  const channelPools = new Map<string, ChannelPool>();
  function getPool(channelKey: string): ChannelPool {
    let pool = channelPools.get(channelKey);
    if (!pool) {
      pool = {
        instanceId: Symbol(channelKey),
        subscribers: new Map(),
        channel: null,
        status: "idle",
        disposed: false,
        retryCount: 0,
        flushScheduled: false,
        disposeScheduled: false,
        attachInFlight: false,
        generation: 0,
        readyGeneration: -1,
        bindingSignature: "",
        retryScheduled: false,
        disposalEpoch: 0,
      };
      channelPools.set(channelKey, pool);
    }
    return pool;
  }
  function refreshAll() {
    const supabase = getSupabase();
    for (const [channelKey, pool] of [...channelPools.entries()]) {
      if (pool.disposed || pool.subscribers.size === 0) continue;
      pool.readyGeneration = -1;
      pool.retryCount = 0;
      pool.retryScheduled = false;
      pool.generation += 1;
      const channel = pool.channel;
      pool.channel = null;
      pool.status = "idle";
      if (channel) {
        void removeChannelSafe(supabase, pool, channel);
      }
      scheduleFlush(supabase, channelKey, pool);
    }
  }
  function disposeAll() {
    const supabase = getSupabase();
    for (const [channelKey, pool] of [...channelPools.entries()]) {
      disposePool(supabase, channelKey, pool, channelPools);
    }
  }
  function ensureAuthListener() {
    if (authListenerInstalled || typeof window === "undefined") return;
    authListenerInstalled = true;
    const supabase = getSupabase();
    void applyRealtimeAuth(supabase);
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.access_token) {
        const realtime = supabase.realtime as {
          setAuth?: (token: string | null) => void;
        };
        if (typeof realtime.setAuth === "function") {
          realtime.setAuth(session.access_token);
        }
      }
      if (
        event === "SIGNED_IN" ||
        event === "TOKEN_REFRESHED" ||
        event === "INITIAL_SESSION"
      ) {
        refreshAll();
      } else if (event === "SIGNED_OUT") {
        disposeAll();
      }
    });
    window.addEventListener("beforeunload", () => {
      subscription.unsubscribe();
      disposeAll();
    });
  }
  function subscribe(
    channelKey: string,
    bindings: BindingConfig[],
    options?: {
      onStatus?: (state: string) => void;
      onReady?: RealtimeReadyCallback;
    }
  ) {
    ensureAuthListener();
    const supabase = getSupabase();
    const pool = getPool(channelKey);
    const id = Symbol(channelKey);
    pool.disposed = false;
    pool.disposeScheduled = false;
    pool.disposalEpoch += 1;
    pool.subscribers.set(id, {
      bindings,
      onStatus: options?.onStatus,
      onReady: options?.onReady,
    });
    scheduleFlush(supabase, channelKey, pool);
    return () => {
      pool.subscribers.delete(id);
      if (pool.subscribers.size > 0) {
        const nextSignature = bindingSignature(collectBindings(pool));
        if (nextSignature !== pool.bindingSignature && pool.channel) {
          const channel = pool.channel;
          pool.channel = null;
          pool.status = "idle";
          void removeChannelSafe(supabase, pool, channel);
          scheduleFlush(supabase, channelKey, pool);
        }
        return;
      }
      scheduleDeferredDispose(supabase, channelKey, pool, channelPools);
    };
  }
  return { subscribe, refreshAll, disposeAll };
}
