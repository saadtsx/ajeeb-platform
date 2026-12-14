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

/** Append history rows without duplicate (status + created_at identity). */
export function mergeHistoryEntries(
  current: HistoryEntry[],
  incoming: HistoryEntry[]
): HistoryEntry[] {
  const merged = [...current];
  for (const entry of incoming) {
    const exists = merged.some(
      (h) => h.status === entry.status && h.created_at === entry.created_at
    );
    if (!exists) merged.push(entry);
  }
  merged.sort(
    (a, b) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );
  return merged;
}

/** Compare ISO timestamps; returns true when `candidate` is same or newer than `baseline`. */
export function isSameOrNewerTimestamp(
  candidate: string | null | undefined,
  baseline: string | null | undefined
): boolean {
  if (!candidate) return false;
  const next = Date.parse(candidate);
  if (!Number.isFinite(next)) return false;
  if (!baseline) return true;
  const previous = Date.parse(baseline);
  if (next !== previous) return next > previous;
  // Date.parse drops the last three digits of a PostgreSQL microsecond timestamp.
  const remainder = (iso: string) =>
    (iso.match(/\.(\d+)/)?.[1] ?? "").padEnd(6, "0").slice(3, 6);
  return remainder(candidate) >= remainder(baseline);
}
