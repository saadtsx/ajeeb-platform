import { StoreCategoryGrid } from "@/components/ajeeb/store-detail/store-category-grid";
import { ProductCard } from "@/components/ajeeb/product-card";
import type { MerchantProductRow } from "@/server/queries/products";
import type { StoreCategoryTileWithHref } from "@/lib/store-category-assets";
import type { ProductMerchantMeta } from "@/components/ajeeb/product-card";

export function StoreLanding({
  locale,
  categoryTiles,
  products,
  merchantMeta,
  allHref,
  selector,
}: {
  locale: string;
  categoryTiles: StoreCategoryTileWithHref[];
  products: MerchantProductRow[];
  merchantMeta: ProductMerchantMeta;
  allHref: string;
  selector?: string | null;
}) {
  const ar = locale === "ar";
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-start md:gap-8">
      <StoreCategoryGrid locale={locale} tiles={categoryTiles} allHref={allHref} />
      <div className="min-w-0 flex-1">
        {products.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {products.map((product) => (
              <ProductCard
                key={product.id}
                locale={locale}
                product={product}
                merchant={merchantMeta}
                addressId={selector}
              />
            ))}
          </div>
        ) : (
          <p className="py-10 text-center text-sm font-medium text-ajeeb-muted">
            {ar ? "لا توجد منتجات في هذا القسم حالياً." : "No products in this section yet."}
          </p>
        )}
      </div>
    </div>
  );
}
