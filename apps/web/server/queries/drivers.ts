import { createClient } from "@/lib/supabase/server";
import { ACTIVE_DELIVERY_STATUSES } from "@/lib/deliveries/statuses";
import { getShiftsForDrivers } from "@/server/queries/driver-shifts";
import { refreshStaleManualOffline } from "@/server/queries/driver-availability";
import { computeDriverOnline, saudiNow } from "@/lib/time/saudi";
import {
  enrichDriverRecord,
  isDriverRecord,
  type DriverRecord,
  type DriverRow,
} from "@/lib/drivers/record";

export type { DriverRow } from "@/lib/drivers/record";

const DRIVER_RECORD_SELECT =
  "id, user_id, full_name, phone, status, is_available, unavailable_reason, manual_off_since";

async function enrichDriverRecords(
  records: DriverRecord[]
): Promise<DriverRow[]> {
  if (records.length === 0) return [];

  const supabase = await createClient();
  const refreshed = await refreshStaleManualOffline(records);
  const driverIds = refreshed.map((d) => d.id);
  const [ordersInHand, shiftsByDriver] = await Promise.all([
    getActiveDeliveryCounts(supabase, driverIds),
    getShiftsForDrivers(driverIds),
  ]);
  const now = saudiNow();

  return refreshed.map((record) =>
    enrichDriverRecord(
      record,
      ordersInHand[record.id] ?? 0,
      computeDriverOnline(
        record.is_available,
        shiftsByDriver[record.id] ?? [],
        now
      ).online
    )
  );
}

export async function getDriverByUserId(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("drivers")
    .select(DRIVER_RECORD_SELECT)
    .eq("user_id", userId)
    .maybeSingle();

  if (!isDriverRecord(data)) return null;

  const [refreshed] = await refreshStaleManualOffline([data]);
  if (!refreshed) return null;

  const [row] = await enrichDriverRecords([refreshed]);
  return row ?? null;
}

export async function getMerchantAssignableDrivers(merchantId: string) {
  const supabase = await createClient();

  const { data: owned } = await supabase
    .from("drivers")
    .select(DRIVER_RECORD_SELECT)
    .eq("merchant_id", merchantId)
    .eq("status", "active");

  const ownedDrivers = ((owned ?? []) as unknown[]).filter(isDriverRecord);

  const { data: platform } = await supabase
    .from("drivers")
    .select(DRIVER_RECORD_SELECT)
    .eq("status", "active")
    .eq("approved_for_all_merchants", true)
    .is("merchant_id", null);

  const seen = new Set(ownedDrivers.map((d) => d.id));
  const merged: DriverRecord[] = [...ownedDrivers];
  for (const row of (platform ?? []) as unknown[]) {
    if (!isDriverRecord(row) || seen.has(row.id)) continue;
    merged.push(row);
  }

  return enrichDriverRecords(merged);
}

/** Drivers owned by this merchant (for shift management). */
export async function getMerchantLinkedDrivers(
  merchantId: string
): Promise<DriverRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("drivers")
    .select(DRIVER_RECORD_SELECT)
    .eq("merchant_id", merchantId)
    .order("full_name");

  const drivers = ((data ?? []) as unknown[]).filter(isDriverRecord);
  return enrichDriverRecords(drivers);
}

async function getActiveDeliveryCounts(
  supabase: Awaited<ReturnType<typeof createClient>>,
  driverIds: string[]
): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  if (driverIds.length === 0) return counts;

  const { data } = await supabase
    .from("deliveries")
    .select("driver_id")
    .in("driver_id", driverIds)
    .in("status", ACTIVE_DELIVERY_STATUSES);

  for (const row of (data ?? []) as Array<{ driver_id: string | null }>) {
    if (!row.driver_id) continue;
    counts[row.driver_id] = (counts[row.driver_id] ?? 0) + 1;
  }
  return counts;
}
