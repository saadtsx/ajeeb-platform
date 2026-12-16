import type { HistoryEntry } from "@/lib/realtime/types";
import type { CustomerOrderListItem } from "@/components/customer/customer-orders-tabs";

/** Merge reconciled list rows by order id; preserve sort (newest first). */
export function mergeCustomerOrderListItems(
  current: CustomerOrderListItem[],
  incoming: CustomerOrderListItem[]
): CustomerOrderListItem[] {
  const byId = new Map(current.map((o) => [o.id, o]));

  for (const row of incoming) {
    const existing = byId.get(row.id);
    if (!existing) {
      byId.set(row.id, row);
      continue;
    }
    if (!isSameOrNewerTimestamp(row.updatedAt, existing.updatedAt)) continue;
    byId.set(row.id, {
      ...existing,
      ...row,
      status: row.status,
    });
  }

  return [...byId.values()].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

// Date.parse keeps milliseconds only. Preserve the rest of PostgreSQL's
// fractional second separately, without multiplying epoch times past 2^53.
function instant(iso: string) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  const tail = (iso.match(/\.(\d+)/)?.[1] ?? "").padEnd(6, "0").slice(3, 6);
  return { ms, us: Number(tail) };
}

function compare(a: NonNullable<ReturnType<typeof instant>>, b: typeof a) {
  return a.ms - b.ms || a.us - b.us;
}

/** A status and an instant identify an event within one order. First note wins. */
export function historyKey(entry: HistoryEntry, at = instant(entry.created_at)) {
  return JSON.stringify([entry.status, at ? [at.ms, at.us] : entry.created_at]);
}

export function mergeHistoryEntries(
  current: HistoryEntry[],
  incoming: HistoryEntry[]
): HistoryEntry[] {
  const seen = new Set<string>();
  const rows = [];
  for (const entry of [...current, ...incoming]) {
    const at = instant(entry.created_at);
    const key = historyKey(entry, at);
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({ entry, at });
  }
  // Stable ties preserve arrival order. Keep malformed rows distinct at the end.
  rows.sort(({ at: a }, { at: b }) =>
    a && b ? compare(a, b) : Number(!!b) - Number(!!a)
  );
  return rows.map(({ entry }) => entry);
}

/** Compare ISO timestamps; returns true when `candidate` is same or newer than `baseline`. */
export function isSameOrNewerTimestamp(
  candidate: string | null | undefined,
  baseline: string | null | undefined
): boolean {
  if (!candidate) return false;
  const next = instant(candidate);
  if (!next) return false;
  if (!baseline) return true;
  const previous = instant(baseline);
  return previous !== null && compare(next, previous) >= 0;
}
