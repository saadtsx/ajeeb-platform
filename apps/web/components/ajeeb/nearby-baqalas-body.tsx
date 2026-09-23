"use client";

import { useMemo, useState } from "react";
import type { NearbyMerchant } from "@/server/queries/merchants";
import { StoreCard } from "./store-card";
import { StoreFilterChips, type StoreFilterMode } from "./store-filter-chips";
import { CustomerEmptyPanel } from "@/components/customer/customer-empty-panel";
import { useNearbyMerchantStatus } from "./nearby-baqalas-live";

function applyStoreFilter(
  stores: NearbyMerchant[],
  mode: StoreFilterMode
): NearbyMerchant[] {
  const list = [...stores];
  if (mode === "open") return list.filter((s) => s.is_open);
  if (mode === "all") return list;
  if (mode === "fastest") {
    return list.sort(
      (a, b) =>
        (a.avg_delivery_minutes || Number.POSITIVE_INFINITY) -
        (b.avg_delivery_minutes || Number.POSITIVE_INFINITY)
    );
  }
  if (mode === "nearest") {
    return list.sort(
      (a, b) =>
        (Number(a.distance_km) || Number.POSITIVE_INFINITY) -
        (Number(b.distance_km) || Number.POSITIVE_INFINITY)
    );
  }
  if (mode === "lowestFee") {
    return list.sort(
      (a, b) => Number(a.delivery_fee_sar) - Number(b.delivery_fee_sar)
    );
  }
  return list.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
}

/** Homepage-only Nearby Baqalas body — a horizontal swipe rail on mobile and
 * a reusable-card grid on desktop, both fed by the same live-refreshed store
 * list. Kept separate from BakalasNearYouMobileList (used by /stores), which
 * stays untouched. */
export function NearbyBaqalasBody({
  locale,
  stores,
  addressId,
  lat,
  lng,
  isPreview,
  emptyFilterMessage,
}: {
  locale: string;
  stores: NearbyMerchant[];
  addressId?: string | null;
  lat: number;
  lng: number;
  isPreview: boolean;
  emptyFilterMessage: string;
}) {
  const [filter, setFilter] = useState<StoreFilterMode>("open");
  const liveStores = useNearbyMerchantStatus(stores, lat, lng, isPreview);
  const filtered = useMemo(
    () => applyStoreFilter(liveStores, filter),
    [liveStores, filter]
  );

  return (
    <>
      <div className="md:hidden">
        <StoreFilterChips value={filter} onChange={setFilter} />

        {filtered.length === 0 ? (
          <CustomerEmptyPanel title={emptyFilterMessage} className="py-8" />
        ) : (
          <div
            className="-mx-3 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto ps-3 pe-3 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            role="list"
          >
            {filtered.map((store) => (
              <div
                key={store.id}
                role="listitem"
                className="w-[280px] shrink-0 snap-start"
              >
                <StoreCard locale={locale} store={store} addressId={addressId} />
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="hidden grid-cols-1 gap-4 sm:grid-cols-2 md:grid md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {liveStores.map((store, i) => (
          <StoreCard
            key={store.id}
            locale={locale}
            store={store}
            addressId={addressId}
            index={i}
          />
        ))}
      </div>
    </>
  );
}
