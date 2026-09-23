"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { MerchantProductRow } from "@/server/queries/products";
import type { StoreCategoryTile, StoreCategoryTileId } from "@/lib/store-category-assets";
import { storeCategoryHref } from "@/lib/store-category-assets";
import { ProductGrid } from "@/components/customer/product-grid";
import { CustomerEmptyPanel } from "@/components/customer/customer-empty-panel";
import { BagIcon, ChevronIcon } from "@/components/ajeeb/icons";
import { homeSectionTitle } from "@/lib/home-layout";

type SortKey = "recommended" | "price-asc" | "price-desc" | "name";

function OffersEmptyState({
  locale,
  storeHref,
}: {
  locale: string;
  storeHref: string;
}) {
  const ar = locale === "ar";
  return (
    <CustomerEmptyPanel
      icon={<BagIcon className="h-7 w-7" />}
      title={ar ? "لا توجد عروض حالياً" : "No offers right now"}
      description={
        ar
          ? "لا يوجد منتج مخفّض في هذا المتجر الآن. تصفّح باقي الأقسام أو عد لاحقاً."
          : "This store has no discounted items at the moment. Browse other categories or check back soon."
      }
      action={
        <Link
          href={storeHref}
          className="inline-flex rounded-full bg-ajeeb px-6 py-2.5 text-sm font-bold text-white hover:bg-ajeeb-deep"
        >
          {ar ? "تصفح الأقسام" : "Browse categories"}
        </Link>
      }
    />
  );
}

export function StoreCategoryBrowse({
  locale,
  merchantId,
  merchantName,
  categoryTiles,
  activeCategoryId,
  products,
  deliveryFeeSar,
  minOrderSar,
  freeDeliveryThresholdSar,
  orderingDisabled,
  addressId,
  initialSearch,
}: {
  locale: string;
  merchantId: string;
  merchantName: string;
  categoryTiles: StoreCategoryTile[];
  activeCategoryId: StoreCategoryTileId;
  products: MerchantProductRow[];
  deliveryFeeSar: number;
  minOrderSar: number;
  freeDeliveryThresholdSar: number;
  orderingDisabled?: boolean;
  addressId?: string | null;
  initialSearch?: string;
}) {
  const ar = locale === "ar";
  const activeTile = categoryTiles.find((t) => t.id === activeCategoryId);
  const categoryLabel = activeTile
    ? ar
      ? activeTile.name_ar
      : activeTile.name_en
    : activeCategoryId;

  const [sort, setSort] = useState<SortKey>("recommended");

  const sorted = useMemo(() => {
    const list = [...products];
    switch (sort) {
      case "price-asc":
        return list.sort((a, b) => Number(a.price_sar) - Number(b.price_sar));
      case "price-desc":
        return list.sort((a, b) => Number(b.price_sar) - Number(a.price_sar));
      case "name":
        return list.sort((a, b) =>
          (ar ? a.name_ar : a.name_en).localeCompare(ar ? b.name_ar : b.name_en)
        );
      default:
        return list.sort(
          (a, b) => Number(b.discount_percent ?? 0) - Number(a.discount_percent ?? 0)
        );
    }
  }, [products, sort, ar]);

  const storeHref = `/${locale}/stores/${merchantId}${addressId ? `?addressId=${addressId}` : ""}`;

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
      {/* Sidebar — desktop */}
      <aside className="hidden w-56 shrink-0 lg:block">
        <div className="sticky top-24 space-y-6 rounded-3xl border border-ajeeb-border/70 bg-white p-4 shadow-[0_1px_3px_rgba(45,17,84,0.06)]">
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-ajeeb-muted">
              {ar ? "الأقسام" : "Departments"}
            </p>
            <ul className="space-y-1">
              {categoryTiles.map((tile) => {
                const label = ar ? tile.name_ar : tile.name_en;
                const active = tile.id === activeCategoryId;
                return (
                  <li key={tile.id}>
                    <Link
                      href={storeCategoryHref(locale, merchantId, tile.id, addressId)}
                      className={`block rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
                        active
                          ? "bg-ajeeb text-white"
                          : "text-ajeeb-text hover:bg-ajeeb-lavender"
                      }`}
                    >
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-ajeeb-muted">
              {ar ? "ترتيب" : "Sort by"}
            </p>
            <ul className="space-y-1">
              {(
                [
                  ["recommended", ar ? "موصى به" : "Recommended"],
                  ["price-asc", ar ? "السعر: الأقل" : "Price: Low to high"],
                  ["price-desc", ar ? "السعر: الأعلى" : "Price: High to low"],
                  ["name", ar ? "الاسم" : "Name"],
                ] as const
              ).map(([key, label]) => (
                <li key={key}>
                  <button
                    type="button"
                    onClick={() => setSort(key)}
                    className={`w-full rounded-xl px-3 py-2 text-start text-sm font-semibold transition-colors ${
                      sort === key
                        ? "bg-ajeeb-lavender text-ajeeb"
                        : "text-ajeeb-text hover:bg-ajeeb-lavender/60"
                    }`}
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <Link
            href={storeHref}
            className="inline-flex items-center justify-center gap-1 text-center text-xs font-bold text-ajeeb hover:text-ajeeb-deep"
          >
            <ChevronIcon className="h-3.5 w-3.5 rotate-180 rtl:rotate-0" />
            {ar ? "العودة للمتجر" : "Back to store"}
          </Link>
        </div>
      </aside>

      {/* Main */}
      <div className="min-w-0 flex-1">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className={homeSectionTitle}>
              {categoryLabel}
            </h1>
            <p className="mt-0.5 text-sm font-medium text-ajeeb-muted">
              {merchantName} · {sorted.length}{" "}
              {ar ? "منتج" : sorted.length === 1 ? "product" : "products"}
            </p>
          </div>
          <Link
            href={storeHref}
            className="text-sm font-bold text-ajeeb hover:text-ajeeb-deep lg:hidden"
          >
            {ar ? "المتجر" : "Store home"}
          </Link>
        </div>

        {/* Mobile department chips */}
        <div className="mb-4 flex gap-2 overflow-x-auto pb-1 lg:hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {categoryTiles.map((tile) => {
            const label = ar ? tile.name_ar : tile.name_en;
            const active = tile.id === activeCategoryId;
            return (
              <Link
                key={tile.id}
                href={storeCategoryHref(locale, merchantId, tile.id, addressId)}
                className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                  active
                    ? "bg-ajeeb text-white"
                    : "border border-ajeeb-border bg-white text-ajeeb-text"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </div>

        {sorted.length === 0 && activeCategoryId === "offers" ? (
          <OffersEmptyState locale={locale} storeHref={storeHref} />
        ) : (
          <ProductGrid
            locale={locale}
            merchantId={merchantId}
            merchantName={merchantName}
            products={sorted}
            deliveryFeeSar={deliveryFeeSar}
            minOrderSar={minOrderSar}
            freeDeliveryThresholdSar={freeDeliveryThresholdSar}
            orderingDisabled={orderingDisabled}
            addressId={addressId}
            initialSearch={initialSearch}
          />
        )}
      </div>
    </div>
  );
}
