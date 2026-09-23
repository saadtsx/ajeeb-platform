import type { DriverAvailabilityFields } from "@/lib/drivers/availability";

/** Driver columns selected from public.drivers before availability enrichment. */
export type DriverRecord = DriverAvailabilityFields & {
  user_id: string;
  full_name: string;
  phone: string;
  status: string;
};

/** Merchant-assignable driver row with computed availability fields. */
export type DriverRow = DriverRecord & {
  is_online: boolean;
  orders_in_hand: number;
};

export function isDriverRecord(value: unknown): value is DriverRecord {
  if (!value || typeof value !== "object") return false;
  const row = value as Record<string, unknown>;
  return (
    typeof row.id === "string" &&
    typeof row.user_id === "string" &&
    typeof row.full_name === "string" &&
    typeof row.phone === "string" &&
    typeof row.status === "string" &&
    typeof row.is_available === "boolean" &&
    (row.unavailable_reason === null ||
      typeof row.unavailable_reason === "string") &&
    (row.manual_off_since === null || typeof row.manual_off_since === "string")
  );
}

export function enrichDriverRecord(
  record: DriverRecord,
  ordersInHand: number,
  isOnline: boolean
): DriverRow {
  return {
    ...record,
    orders_in_hand: ordersInHand,
    is_online: isOnline,
  };
}
