import { createAdminClient } from "@/lib/supabase/admin";
import type { ShiftRow } from "@/lib/time/saudi";

const SHIFT_SELECT =
  "id, driver_id, day_of_week, shift_date, start_date, end_date, start_time, end_time";

/** Shifts for a single driver, ordered for display. */
export async function getDriverShifts(driverId: string): Promise<ShiftRow[]> {
  const { data } = await createAdminClient()
    .from("driver_shifts")
    .select(SHIFT_SELECT)
    .eq("driver_id", driverId)
    .order("start_date", { ascending: true, nullsFirst: true })
    .order("day_of_week", { ascending: true, nullsFirst: true })
    .order("start_time", { ascending: true });

  return (data ?? []) as ShiftRow[];
}

/** Shifts grouped by driver id, for a set of drivers. */
export async function getShiftsForDrivers(
  driverIds: string[]
): Promise<Record<string, ShiftRow[]>> {
  const grouped: Record<string, ShiftRow[]> = {};
  if (driverIds.length === 0) return grouped;

  const { data } = await createAdminClient()
    .from("driver_shifts")
    .select(SHIFT_SELECT)
    .in("driver_id", driverIds);

  for (const row of (data ?? []) as ShiftRow[]) {
    (grouped[row.driver_id] ??= []).push(row);
  }
  return grouped;
}
