"use client";

import { useMemo, useState } from "react";
import type { MerchantProductRow } from "@/server/queries/products";
import type { StoreCategoryTile, StoreCategoryTileId } from "@/lib/store-category-assets";
import { ProductCard, type ProductMerchantMeta } from "@/components/ajeeb/product-card";
import { SearchIcon } from "@/components/ajeeb/icons";
import { CustomerEmptyPanel } from "@/components/customer/customer-empty-panel";

export function ProductGrid({
  locale,
  merchantId,
  merchantName,
  products,
  deliveryFeeSar,
  minOrderSar,
  freeDeliveryThresholdSar,
  orderingDisabled,
  showCategoryChips,
  categoryChips,
  activeCategoryId,
  onCategoryChange,
  addressId,
  initialSearch,
}: {
  locale: string;
  merchantId: string;
  merchantName: string;
  products: MerchantProductRow[];
  deliveryFeeSar: number;
  minOrderSar: number;
  freeDeliveryThresholdSar: number;
  orderingDisabled?: boolean;
  showCategoryChips?: boolean;
  categoryChips?: StoreCategoryTile[];
  activeCategoryId?: StoreCategoryTileId | null;
  onCategoryChange?: (id: StoreCategoryTileId) => void;
  addressId?: string | null;
  /** Pre-fills the search box — used when a customer arrives from the
   * "available at these baqalas" category banner so results narrow
   * immediately instead of showing the store's full aisle. */
  initialSearch?: string;
}) {
  const ar = locale === "ar";
  const [search, setSearch] = useState(initialSearch ?? "");
  // Some categories carry hundreds of SKUs (one demo category alone has
  // 513) — rendering all of them client-side as DOM nodes is a real
  // perf cliff, especially on mobile. Search still runs over the full
  // `products` list below; only the rendered grid is capped.
  const RENDER_CAP = 60;

  const merchant: ProductMerchantMeta = {
    merchantId,
    merchantName,
    deliveryFeeSar,
    minOrderSar,
    freeDeliveryThresholdSar,
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.display_name.toLowerCase().includes(q) ||
        p.name_en.toLowerCase().includes(q) ||
        p.name_ar.includes(q)
    );
  }, [products, search]);

  return (
    <div className="flex w-full flex-col gap-4">
      <label className="flex items-center gap-2 rounded-full border border-ajeeb-border bg-white px-4 py-2.5 transition-colors focus-within:border-ajeeb">
        <SearchIcon className="h-4 w-4 shrink-0 text-ajeeb-muted" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={ar ? "ابحث في منتجات المتجر" : "Search store products"}
          className="w-full border-0 bg-transparent p-0 text-sm font-medium text-ajeeb-text outline-none placeholder:text-ajeeb-muted"
        />
      </label>

      {showCategoryChips && categoryChips && categoryChips.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {categoryChips.map((chip) => {
            const label = ar ? chip.name_ar : chip.name_en;
            const active = activeCategoryId === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => onCategoryChange?.(chip.id)}
                className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                  active
                    ? "bg-ajeeb text-white"
                    : "border border-ajeeb-border bg-white text-ajeeb-text [@media(hover:hover)_and_(pointer:fine)]:hover:border-ajeeb/40"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {filtered.length === 0 ? (
        <CustomerEmptyPanel title={ar ? "لا توجد منتجات مطابقة" : "No matching products"} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {filtered.slice(0, RENDER_CAP).map((product) => (
              <ProductCard
                key={product.id}
                locale={locale}
                product={product}
                merchant={merchant}
                disabled={orderingDisabled}
                addressId={addressId}
              />
            ))}
          </div>
          {filtered.length > RENDER_CAP && (
            <p className="text-center text-xs font-medium text-ajeeb-muted">
              {ar
                ? `عرض ${RENDER_CAP} من أصل ${filtered.length} منتج — استخدم البحث لتضييق النتائج`
                : `Showing ${RENDER_CAP} of ${filtered.length} products — search to narrow it down`}
            </p>
          )}
        </>
      )}
    </div>
  );
}
