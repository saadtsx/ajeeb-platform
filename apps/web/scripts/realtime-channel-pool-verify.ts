/**

 * Idempotent channel-pool teardown + route-navigation lifecycle regression.

 * Run: npx tsx scripts/realtime-channel-pool-verify.ts

 */

import {

  createRealtimePoolManager,

  type BindingConfig,

  type BrowserSupabaseClient,

} from "../lib/realtime/channel-pool";



let passed = 0;

let failed = 0;

const unhandledRejections: unknown[] = [];



process.on("unhandledRejection", (reason) => {

  unhandledRejections.push(reason);

});



function ok(msg: string) {

  passed++;

  console.log(`  ✓ ${msg}`);

}



function fail(msg: string, detail?: string) {

  failed++;

  console.error(`  ✗ ${msg}`, detail ?? "");

}



type MockChannel = {

  topic: string;

  closed: boolean;

  statusCb?: (status: string) => void;

  on: () => MockChannel;

  subscribe: (cb: (status: string) => void) => MockChannel;

};



function createRecursiveClosedMock() {

  const channels: MockChannel[] = [];

  const removeCounts = new Map<MockChannel, number>();

  let removeCalls = 0;

  let statusCallbackInvocations = 0;



  const supabase = {

    auth: {

      getSession: async () => ({

        data: { session: { access_token: "test-token" } },

      }),

      onAuthStateChange: () => ({

        data: { subscription: { unsubscribe: () => {} } },

      }),

    },

    realtime: { setAuth: () => {} },

    channel(topic: string) {

      const ch: MockChannel = {

        topic,

        closed: false,

        on() {

          return ch;

        },

        subscribe(cb) {

          ch.statusCb = (status: string) => {

            statusCallbackInvocations += 1;

            if (status === "CLOSED") {

              ch.closed = true;

              const idx = channels.indexOf(ch);

              if (idx !== -1) channels.splice(idx, 1);

            }

            cb(status);

          };

          channels.push(ch);

          queueMicrotask(() => ch.statusCb?.("SUBSCRIBED"));
          return ch;
        },

      };

      return ch as unknown as ReturnType<BrowserSupabaseClient["channel"]>;

    },

    async removeChannel(channel: MockChannel) {

      removeCalls += 1;

      removeCounts.set(channel, (removeCounts.get(channel) ?? 0) + 1);

      if (removeCalls > 200) {

        throw new RangeError("Maximum call stack size exceeded (mock guard)");

      }

      channel.statusCb?.("CLOSED");

      return "ok" as const;

    },

  } as unknown as BrowserSupabaseClient;



  return {

    supabase,

    removeCallCount: () => removeCalls,

    removeCountFor: (ch: MockChannel) => removeCounts.get(ch) ?? 0,

    activeChannels: () => channels.filter((c) => !c.closed),

    statusCallbackInvocations: () => statusCallbackInvocations,

    resetStatusCallbackCount: () => {

      statusCallbackInvocations = 0;

    },

  };

}



function noopBinding(): BindingConfig {

  return {

    event: "UPDATE",

    table: "orders",

    filter: "id=eq.test",

    handler: () => {},

  };

}



function flushMicrotasks(rounds = 8): Promise<void> {

  return new Promise((resolve) => {

    let n = 0;

    const step = () => {

      n += 1;

      if (n >= rounds) resolve();

      else queueMicrotask(step);

    };

    queueMicrotask(step);

  });

}



async function testExplicitPoolDisposal() {

  const mock = createRecursiveClosedMock();

  const manager = createRealtimePoolManager(() => mock.supabase);



  const unsub = manager.subscribe("test-dispose", [noopBinding()]);

  await flushMicrotasks();



  const before = mock.removeCallCount();

  unsub();

  await flushMicrotasks(12);



  const delta = mock.removeCallCount() - before;

  if (delta !== 1) {

    fail("Explicit disposal removes channel once", `removeCalls=${delta}`);

  } else {

    ok("Explicit pool disposal removes channel once (no recursive teardown)");

  }

}



async function testUnexpectedClosedSchedulesBoundedRetry() {

  const mock = createRecursiveClosedMock();

  const manager = createRealtimePoolManager(() => mock.supabase);

  let readyCount = 0;



  manager.subscribe("test-closed", [noopBinding()], {

    onReady: () => {

      readyCount += 1;

    },

  });

  await flushMicrotasks();



  const first = mock.activeChannels()[0];

  if (!first?.statusCb) {

    fail("Unexpected CLOSED setup", "no channel");

    return;

  }



  const beforeRemove = mock.removeCallCount();

  first.statusCb("CLOSED");

  await flushMicrotasks(16);



  if (mock.removeCallCount() - beforeRemove !== 0) {

    fail("Unexpected CLOSED does not call removeChannel from callback");

  } else {

    ok("Unexpected CLOSED does not recursively removeChannel");

  }



  if (readyCount < 2) {

    fail("Unexpected CLOSED schedules reconnect", `readyCount=${readyCount}`);

  } else {

    ok("Unexpected CLOSED schedules bounded reconnect (onReady fires again)");

  }



  if (mock.activeChannels().length !== 1) {

    fail("Reconnect leaves exactly one active channel", `count=${mock.activeChannels().length}`);

  } else {

    ok("Reconnect success establishes exactly one active channel");

  }

}



async function testChannelErrorAndTimedOut() {

  const mock = createRecursiveClosedMock();

  const manager = createRealtimePoolManager(() => mock.supabase);

  let readyCount = 0;



  manager.subscribe("test-errors", [noopBinding()], {

    onReady: () => {

      readyCount += 1;

    },

  });

  await flushMicrotasks();



  const ch = mock.activeChannels()[0];

  if (!ch?.statusCb) {

    fail("Error recovery setup", "no channel");

    return;

  }



  const before = mock.removeCallCount();

  ch.statusCb("CHANNEL_ERROR");

  await flushMicrotasks(16);



  if (mock.removeCallCount() - before !== 1) {

    fail("CHANNEL_ERROR removes channel once outside callback", `delta=${mock.removeCallCount() - before}`);

  } else {

    ok("CHANNEL_ERROR recovers outside callback with single removeChannel");

  }



  if (readyCount < 2 || mock.activeChannels().length !== 1) {

    fail("CHANNEL_ERROR reconnect", `ready=${readyCount} active=${mock.activeChannels().length}`);

  } else {

    ok("CHANNEL_ERROR reconnect leaves one active channel");

  }



  const ch2 = mock.activeChannels()[0];

  const before2 = mock.removeCallCount();

  ch2?.statusCb?.("TIMED_OUT");

  await flushMicrotasks(16);



  if (mock.removeCallCount() - before2 !== 1) {

    fail("TIMED_OUT removes channel once", `delta=${mock.removeCallCount() - before2}`);

  } else {

    ok("TIMED_OUT recovers outside callback with single removeChannel");

  }

}



async function testStrictModeLifecycle() {

  const mock = createRecursiveClosedMock();

  const manager = createRealtimePoolManager(() => mock.supabase);



  const unsub1 = manager.subscribe("test-strict", [noopBinding()]);

  await flushMicrotasks(4);

  unsub1();

  await flushMicrotasks(4);



  const unsub2 = manager.subscribe("test-strict", [noopBinding()]);

  await flushMicrotasks(8);

  unsub2();

  await flushMicrotasks(12);



  if (mock.removeCallCount() > 50) {

    fail("Strict Mode lifecycle avoids teardown storm", `removeCalls=${mock.removeCallCount()}`);

  } else if (mock.activeChannels().length !== 0) {

    fail("Strict Mode leaves zero active channels", `active=${mock.activeChannels().length}`);

  } else {

    ok("Strict Mode mount/unmount/remount/dispose without recursive teardown");

  }

}



async function testSignOutDisposeAll() {

  const mock = createRecursiveClosedMock();

  const manager = createRealtimePoolManager(() => mock.supabase);



  manager.subscribe("pool-a", [noopBinding()]);

  manager.subscribe("pool-b", [noopBinding()]);

  await flushMicrotasks();



  const before = mock.removeCallCount();

  manager.disposeAll();

  await flushMicrotasks(12);



  const delta = mock.removeCallCount() - before;

  if (delta !== 2) {

    fail("disposeAll closes each channel once", `delta=${delta}`);

  } else {

    ok("disposeAll closes each channel once without recursive teardown");

  }



  manager.disposeAll();

  await flushMicrotasks(4);

  if (mock.removeCallCount() - before !== 2) {

    fail("Repeated disposeAll is idempotent");

  } else {

    ok("Repeated disposeAll is idempotent");

  }

}



async function testReconnectSuccessOldGenerationIgnored() {

  const mock = createRecursiveClosedMock();

  const manager = createRealtimePoolManager(() => mock.supabase);

  let readyCount = 0;



  manager.subscribe("test-gen", [noopBinding()], {

    onReady: () => {

      readyCount += 1;

    },

  });

  await flushMicrotasks();



  const first = mock.activeChannels()[0];

  if (!first?.statusCb) {

    fail("Generation test setup", "no channel");

    return;

  }



  const staleCb = first.statusCb;

  staleCb("CLOSED");

  await flushMicrotasks(16);



  const latest = mock.activeChannels().at(-1);

  if (!latest || latest === first) {

    fail("Reconnect success creates new channel instance");

    return;

  }

  ok("Reconnect success creates new channel instance");



  staleCb("CLOSED");

  await flushMicrotasks(8);



  if (readyCount !== 2) {

    fail("Stale generation cannot trigger extra onReady", `readyCount=${readyCount}`);

  } else {

    ok("Stale channel CLOSED cannot affect new generation");

  }

}



async function testStaleCleanupAfterRemount() {

  const mock = createRecursiveClosedMock();

  const manager = createRealtimePoolManager(() => mock.supabase);

  let readyCount = 0;



  const u1 = manager.subscribe("nav-stale", [noopBinding()], {

    onReady: () => {

      readyCount += 1;

    },

  });

  await flushMicrotasks(8);

  u1();

  await flushMicrotasks(12);



  const u2 = manager.subscribe("nav-stale", [noopBinding()], {

    onReady: () => {

      readyCount += 1;

    },

  });

  await flushMicrotasks(8);



  const beforeStale = mock.removeCallCount();

  u1();

  await flushMicrotasks(20);



  if (mock.activeChannels().length !== 1) {

    fail(

      "Stale deferred cleanup must not remove remounted channel",

      `active=${mock.activeChannels().length}`

    );

  } else {

    ok("Stale deferred cleanup does not remove remounted channel");

  }



  if (readyCount < 2) {

    fail("Remounted pool still receives SUBSCRIBED readiness", `readyCount=${readyCount}`);

  } else {

    ok("Remounted pool remains subscribed after stale cleanup");

  }



  if (mock.removeCallCount() - beforeStale > 1) {

    fail("Stale cleanup bounded removeChannel", `delta=${mock.removeCallCount() - beforeStale}`);

  } else {

    ok("Stale cleanup does not storm removeChannel");

  }



  u2();

  await flushMicrotasks(12);



  if (mock.activeChannels().length !== 0) {

    fail("Final unmount leaves zero active channels", `active=${mock.activeChannels().length}`);

  } else {

    ok("Final unmount leaves zero active channels after stale cleanup path");

  }

}



async function testRouteNavigation20Cycles() {

  const mock = createRecursiveClosedMock();

  const manager = createRealtimePoolManager(() => mock.supabase);

  const key = "nav-route-20";

  let maxActive = 0;

  let maxRemoveCalls = 0;

  const callbackCounts: number[] = [];



  for (let i = 0; i < 20; i++) {

    mock.resetStatusCallbackCount();



    const u1 = manager.subscribe(key, [noopBinding()]);

    await flushMicrotasks(6);

    u1();



    const u2 = manager.subscribe(key, [noopBinding()]);

    await flushMicrotasks(10);



    const ch = mock.activeChannels().at(-1);

    ch?.statusCb?.("CLOSED");

    u1();

    await flushMicrotasks(18);



    maxActive = Math.max(maxActive, mock.activeChannels().length);

    maxRemoveCalls = Math.max(maxRemoveCalls, mock.removeCallCount());

    callbackCounts.push(mock.statusCallbackInvocations());



    u2();

    await flushMicrotasks(10);

  }



  if (maxActive > 1) {

    fail("20-cycle navigation keeps at most one active channel while mounted", `maxActive=${maxActive}`);

  } else {

    ok("20-cycle navigation keeps at most one active channel while mounted");

  }



  if (mock.activeChannels().length !== 0) {

    fail("20-cycle navigation ends with zero active channels", `active=${mock.activeChannels().length}`);

  } else {

    ok("20-cycle navigation ends with zero active channels");

  }



  if (maxRemoveCalls > 120) {

    fail("20-cycle navigation bounds removeChannel calls", `maxRemoveCalls=${maxRemoveCalls}`);

  } else {

    ok("20-cycle navigation bounds removeChannel calls");

  }



  const firstCb = callbackCounts[0] ?? 0;

  const lastCb = callbackCounts[callbackCounts.length - 1] ?? 0;

  if (lastCb > firstCb * 3 && lastCb > 30) {

    fail("Callback count does not grow unbounded per cycle", `first=${firstCb} last=${lastCb}`);

  } else {

    ok("Callback count remains bounded across navigation cycles");

  }

}



async function testIntentionalClosedDoesNotRecover() {

  const mock = createRecursiveClosedMock();

  const manager = createRealtimePoolManager(() => mock.supabase);

  let readyCount = 0;



  const unsub = manager.subscribe("intentional-close", [noopBinding()], {

    onReady: () => {

      readyCount += 1;

    },

  });

  await flushMicrotasks(8);



  const before = mock.removeCallCount();

  unsub();

  await flushMicrotasks(12);



  if (mock.removeCallCount() - before !== 1) {

    fail("Intentional close removes once", `delta=${mock.removeCallCount() - before}`);

    return;

  }



  if (readyCount !== 1) {

    fail("Intentional close does not schedule recovery", `readyCount=${readyCount}`);

  } else {

    ok("Intentional CLOSED during disposal does not schedule recovery");

  }

}



async function main() {

  console.log("Channel-pool teardown regression\n");



  await testExplicitPoolDisposal();

  await testUnexpectedClosedSchedulesBoundedRetry();

  await testChannelErrorAndTimedOut();

  await testStrictModeLifecycle();

  await testSignOutDisposeAll();

  await testReconnectSuccessOldGenerationIgnored();

  await testIntentionalClosedDoesNotRecover();



  console.log("\nRoute-navigation lifecycle regression\n");

  await testStaleCleanupAfterRemount();

  await testRouteNavigation20Cycles();



  if (unhandledRejections.length > 0) {

    fail("No unhandled promise rejections", `count=${unhandledRejections.length}`);

  } else {

    ok("No unhandled promise rejections");

  }



  console.log(`\n${passed} passed, ${failed} failed`);

  process.exit(failed ? 1 : 0);

}



main().catch((e) => {

  console.error(e);

  process.exit(1);

});
