import { saudiNow, type SaudiNow } from "@/lib/time/saudi";

export type DriverAvailabilityFields = {
  id: string;
  is_available: boolean;
  unavailable_reason: string | null;
  manual_off_since: string | null;
};

/** Saudi-local YYYY-MM-DD for an ISO timestamp. */
export function saudiDateFromTimestamp(iso: string): string {
  return saudiNow(new Date(iso)).dateStr;
}

/**
 * Manual offline applies only for the Saudi calendar day it was set.
 * On the next day, shift rules take over again.
 */
export function effectiveIsAvailable(
  row: Pick<DriverAvailabilityFields, "is_available" | "manual_off_since">,
  ctx: SaudiNow = saudiNow()
): boolean {
  if (row.is_available) return true;
  if (!row.manual_off_since) return false;
  return saudiDateFromTimestamp(row.manual_off_since) < ctx.dateStr;
}

export function shouldClearStaleManualOff(
  row: Pick<DriverAvailabilityFields, "is_available" | "manual_off_since">,
  ctx: SaudiNow = saudiNow()
): boolean {
  return !row.is_available && effectiveIsAvailable(row, ctx);
}
