import { createAdminClient } from "@/lib/supabase/admin";
import { saudiNow } from "@/lib/time/saudi";
import {
  effectiveIsAvailable,
  shouldClearStaleManualOff,
  type DriverAvailabilityFields,
} from "@/lib/drivers/availability";

/** Clear manual-offline flags from prior Saudi days and return fresh rows. */
export async function refreshStaleManualOffline<
  T extends DriverAvailabilityFields,
>(drivers: T[]): Promise<T[]> {
  const ctx = saudiNow();
  const staleIds = drivers
    .filter((d) => shouldClearStaleManualOff(d, ctx))
    .map((d) => d.id);

  if (staleIds.length > 0) {
    const admin = createAdminClient();
    await admin
      .from("drivers")
      .update({
        is_available: true,
        unavailable_reason: null,
        manual_off_since: null,
      } as never)
      .in("id", staleIds);
  }

  return drivers.map((d) => {
    if (staleIds.includes(d.id)) {
      return {
        ...d,
        is_available: true,
        unavailable_reason: null,
        manual_off_since: null,
      };
    }
    return {
      ...d,
      is_available: effectiveIsAvailable(d, ctx),
    };
  });
}
