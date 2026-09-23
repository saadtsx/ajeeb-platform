"use client";

import { useMemo, useState } from "react";
import { StoreCard } from "./store-card";
import { StoreFilterChips, type StoreFilterMode } from "./store-filter-chips";
import { withLocationSelector } from "@/lib/location/active-delivery";
import { sortStoresByMode } from "@/lib/stores/sort";
import type { NearbyMerchant } from "@/server/queries/merchants";

export type CategoryStrongMerchant = NearbyMerchant & {
  /** Real count of this merchant's products matching the category — not a
   * fabricated score, just how many of their own items matched the aisle. */
  categoryProductCount: number;
};

/** Category discovery — the baqalas near the customer that are strong in
 * this category, ranked by real matching-product count by default, with a
 * real sort control (nearest/fastest/lowest fee/top rated/open now) so the
 * customer isn't stuck with only one ordering. Mobile: horizontal swipe
 * rail. Desktop: grid. Each card deep-links into that baqala already tagged
 * to the category with the search box pre-filled. */
export function CategoryBaqalaDiscovery({
  locale,
  merchants,
  categorySlug,
  searchTerm,
  addressId,
}: {
  locale: string;
  merchants: CategoryStrongMerchant[];
  categorySlug: string;
  searchTerm: string;
  addressId?: string | null;
}) {
  const ar = locale === "ar";
  const [sort, setSort] = useState<StoreFilterMode>("relevant");
  const sorted = useMemo(
    () => sortStoresByMode(merchants, sort),
    [merchants, sort]
  );

  return (
    <div className="flex flex-col gap-3">
      <StoreFilterChips value={sort} onChange={setSort} includeRelevant />

      <div
        className="-mx-3 flex snap-x snap-mandatory gap-3 overflow-x-auto ps-3 pe-3 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:hidden"
        role="list"
      >
        {sorted.map((merchant) => (
          <div key={merchant.id} role="listitem" className="w-[280px] shrink-0 snap-start">
            <CategoryBaqalaCard
              locale={locale}
              merchant={merchant}
              categorySlug={categorySlug}
              searchTerm={searchTerm}
              addressId={addressId}
              ar={ar}
            />
          </div>
        ))}
      </div>

      <div className="hidden gap-4 md:grid md:grid-cols-3 lg:grid-cols-4">
        {sorted.map((merchant) => (
          <CategoryBaqalaCard
            key={merchant.id}
            locale={locale}
            merchant={merchant}
            categorySlug={categorySlug}
            searchTerm={searchTerm}
            addressId={addressId}
            ar={ar}
          />
        ))}
      </div>
    </div>
  );
}

function CategoryBaqalaCard({
  locale,
  merchant,
  categorySlug,
  searchTerm,
  addressId,
  ar,
}: {
  locale: string;
  merchant: CategoryStrongMerchant;
  categorySlug: string;
  searchTerm: string;
  addressId?: string | null;
  ar: boolean;
}) {
  const qs = searchTerm ? `?q=${encodeURIComponent(searchTerm)}` : "";
  const href = withLocationSelector(
    `/${locale}/stores/${merchant.id}/category/${categorySlug}${qs}`,
    addressId
  );

  return (
    <StoreCard
      locale={locale}
      store={merchant}
      addressId={addressId}
      hrefOverride={href}
      badge={
        ar
          ? `${merchant.categoryProductCount} منتج`
          : `${merchant.categoryProductCount} item${merchant.categoryProductCount === 1 ? "" : "s"}`
      }
    />
  );
}
