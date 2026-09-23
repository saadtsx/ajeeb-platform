"use server";

import { queryNearbyMerchants } from "@/server/queries/merchants";

export type MerchantStatusSnapshot = {
  id: string;
  is_open: boolean;
};

/** Re-checks live open/closed state for the homepage's nearby-baqala cards.
 * `is_open` is derived from merchant_hours at query time (no row-level
 * change event exists to subscribe to), so freshness comes from re-running
 * this real query on an interval rather than a fabricated local timer. */
export async function refreshNearbyMerchantStatusAction(
  lat: number,
  lng: number
): Promise<MerchantStatusSnapshot[]> {
  const { merchants } = await queryNearbyMerchants(lat, lng);
  return merchants.map((m) => ({ id: m.id, is_open: m.is_open }));
}
