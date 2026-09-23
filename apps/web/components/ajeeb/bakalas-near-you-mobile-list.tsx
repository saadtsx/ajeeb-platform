"use client";

import { useMemo, useState } from "react";
import type { NearbyMerchant } from "@/server/queries/merchants";
import {
  StoreFilterChips,
  type StoreFilterMode,
} from "./store-filter-chips";
import { HomeStoreCard } from "./home-store-card";
import { CustomerEmptyPanel } from "@/components/customer/customer-empty-panel";

function applyStoreFilter(
  stores: NearbyMerchant[],
  mode: StoreFilterMode
): NearbyMerchant[] {
  const list = [...stores];

  if (mode === "open") {
    return list.filter((s) => s.is_open);
  }

  if (mode === "all") {
    return list;
  }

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

export function BakalasNearYouMobileList({
  locale,
  stores,
  addressId,
  emptyMessage,
  initialFilter = "open",
  includeAllFilter = false,
  stickyFilters = false,
}: {
  locale: string;
  stores: NearbyMerchant[];
  addressId?: string | null;
  emptyMessage: string;
  initialFilter?: StoreFilterMode;
  includeAllFilter?: boolean;
  stickyFilters?: boolean;
}) {
  const [filter, setFilter] = useState<StoreFilterMode>(initialFilter);
  const filtered = useMemo(
    () => applyStoreFilter(stores, filter),
    [stores, filter]
  );

  return (
    <div className="md:hidden">
      <div
        className={
          stickyFilters
            ? "sticky top-[60px] z-30 -mx-3 bg-white px-3 pb-2 pt-1"
            : undefined
        }
      >
        <StoreFilterChips
          value={filter}
          onChange={setFilter}
          includeAll={includeAllFilter}
        />
      </div>

      {filtered.length === 0 ? (
        <CustomerEmptyPanel title={emptyMessage} className="py-8" />
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((store) => (
            <HomeStoreCard
              key={store.id}
              locale={locale}
              store={store}
              addressId={addressId}
            />
          ))}
        </div>
      )}
    </div>
  );
}
