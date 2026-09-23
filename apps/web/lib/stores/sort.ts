import type { NearbyMerchant } from "@/server/queries/merchants";
import type { StoreFilterMode } from "@/components/ajeeb/store-filter-chips";

/** Real-data sort for any NearbyMerchant list — "relevant" is a no-op (keeps
 * whatever meaningful order the caller already computed, e.g. category
 * match-count ranking), everything else sorts off real merchant fields. */
export function sortStoresByMode<T extends NearbyMerchant>(
  stores: T[],
  mode: StoreFilterMode
): T[] {
  const list = [...stores];

  switch (mode) {
    case "open":
      return list.filter((s) => s.is_open);
    case "nearest":
      return list.sort(
        (a, b) =>
          (Number(a.distance_km) || Number.POSITIVE_INFINITY) -
          (Number(b.distance_km) || Number.POSITIVE_INFINITY)
      );
    case "fastest":
      return list.sort(
        (a, b) =>
          (a.avg_delivery_minutes || Number.POSITIVE_INFINITY) -
          (b.avg_delivery_minutes || Number.POSITIVE_INFINITY)
      );
    case "lowestFee":
      return list.sort(
        (a, b) => Number(a.delivery_fee_sar) - Number(b.delivery_fee_sar)
      );
    case "topRated":
      return list.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    case "relevant":
    case "all":
    default:
      return list;
  }
}
