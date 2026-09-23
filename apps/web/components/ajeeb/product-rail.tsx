"use client";

import type { MerchantProductRow } from "@/server/queries/products";
import { ProductCard, type ProductMerchantMeta } from "./product-card";
import { HomeSectionHeading } from "./home-section-heading";

export type ProductRailItem = {
  product: MerchantProductRow;
  merchant: ProductMerchantMeta;
};

export function ProductRail({
  locale,
  title,
  subtitle,
  storeHref,
  seeAllHref,
  items,
  products,
  merchant,
  addressId,
}: {
  locale: string;
  title: string;
  subtitle?: string;
  storeHref?: string;
  seeAllHref?: string;
  items?: ProductRailItem[];
  products?: MerchantProductRow[];
  merchant?: ProductMerchantMeta;
  addressId?: string | null;
}) {
  const ar = locale === "ar";

  const railItems: ProductRailItem[] =
    items ??
    (products && merchant
      ? products.map((product) => ({ product, merchant }))
      : []);

  const allLink = seeAllHref ?? storeHref;

  if (!railItems.length) return null;

  return (
    <section aria-label={title}>
      <HomeSectionHeading
        title={title}
        subtitle={subtitle}
        href={allLink}
        linkLabel={ar ? "عرض الكل" : "See all"}
      />

      {/* Mobile: horizontal scroll · Desktop: 5–6 column grid */}
      <div
        className="flex gap-3 overflow-x-auto pb-2 [scrollbar-width:thin] snap-x snap-mandatory lg:grid lg:grid-cols-5 lg:gap-4 lg:overflow-visible lg:pb-0 xl:grid-cols-6"
      >
        {railItems.map(({ product, merchant: itemMerchant }) => (
          <ProductCard
            key={product.id}
            locale={locale}
            product={product}
            merchant={itemMerchant}
            showMerchantName
            compact
            addressId={addressId}
          />
        ))}
      </div>
    </section>
  );
}
