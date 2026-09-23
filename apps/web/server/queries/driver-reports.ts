import { createAdminClient } from "@/lib/supabase/admin";
import { ACTIVE_DELIVERY_STATUSES } from "@/lib/deliveries/statuses";

export type ReportPeriod = "daily" | "weekly" | "monthly";

export type DriverReportRow = {
  id: string;
  name: string;
  delivered: number; // delivered within the selected period
  assigned: number; // assigned within the selected period
  activeNow: number; // currently in hand (not delivered/failed)
};

export type DriverReport = {
  period: ReportPeriod;
  sinceISO: string;
  rows: DriverReportRow[];
  totals: { delivered: number; assigned: number; activeNow: number };
};

/** Start of the selected period (local time), as an ISO string. */
function periodSince(period: ReportPeriod): Date {
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    0,
    0,
    0
  );
  if (period === "daily") return startOfToday;
  if (period === "weekly") {
    const d = new Date(startOfToday);
    d.setDate(d.getDate() - 6); // last 7 days including today
    return d;
  }
  return new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0); // month start
}

export async function getMerchantDriverReport(
  merchantId: string,
  period: ReportPeriod
): Promise<DriverReport> {
  const admin = createAdminClient();
  const since = periodSince(period);
  const sinceISO = since.toISOString();

  const { data: owned } = await admin
    .from("drivers")
    .select("id, full_name")
    .eq("merchant_id", merchantId);

  const drivers = ((owned ?? []) as Array<{
    id: string;
    full_name: string;
  }>).filter((d) => d.id && d.full_name);

  const rowsById = new Map<string, DriverReportRow>();
  for (const d of drivers) {
    rowsById.set(d.id, {
      id: d.id,
      name: d.full_name,
      delivered: 0,
      assigned: 0,
      activeNow: 0,
    });
  }

  // Delivered within the period (this merchant's orders).
  const { data: delivered } = await admin
    .from("deliveries")
    .select("driver_id, orders!inner(merchant_id)")
    .eq("orders.merchant_id", merchantId)
    .eq("status", "delivered")
    .gte("delivered_at", sinceISO);

  for (const r of (delivered ?? []) as Array<{ driver_id: string | null }>) {
    const row = r.driver_id && rowsById.get(r.driver_id);
    if (row) row.delivered += 1;
  }

  // Assigned within the period (this merchant's orders).
  const { data: assigned } = await admin
    .from("deliveries")
    .select("driver_id, orders!inner(merchant_id)")
    .eq("orders.merchant_id", merchantId)
    .gte("assigned_at", sinceISO);

  for (const r of (assigned ?? []) as Array<{ driver_id: string | null }>) {
    const row = r.driver_id && rowsById.get(r.driver_id);
    if (row) row.assigned += 1;
  }

  // Currently in hand (not delivered/failed), regardless of period.
  const { data: active } = await admin
    .from("deliveries")
    .select("driver_id, orders!inner(merchant_id)")
    .eq("orders.merchant_id", merchantId)
    .in("status", ACTIVE_DELIVERY_STATUSES);

  for (const r of (active ?? []) as Array<{ driver_id: string | null }>) {
    const row = r.driver_id && rowsById.get(r.driver_id);
    if (row) row.activeNow += 1;
  }

  const rows = [...rowsById.values()].sort(
    (a, b) => b.delivered - a.delivered || a.name.localeCompare(b.name)
  );

  const totals = rows.reduce(
    (acc, r) => ({
      delivered: acc.delivered + r.delivered,
      assigned: acc.assigned + r.assigned,
      activeNow: acc.activeNow + r.activeNow,
    }),
    { delivered: 0, assigned: 0, activeNow: 0 }
  );

  return { period, sinceISO, rows, totals };
}
