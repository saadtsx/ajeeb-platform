import Link from "next/link";
import { notFound } from "next/navigation";
import { HomeSectionHeading } from "@/components/ajeeb/home-section-heading";
import { CustomerEmptyPanel } from "@/components/customer/customer-empty-panel";
import { BagIcon } from "@/components/ajeeb/icons";
import {
  CategoryBaqalaDiscovery,
  type CategoryStrongMerchant,
} from "@/components/ajeeb/category-baqala-discovery";
import {
  getCategorySearchTerm,
  getStoreCategoryTile,
  isStoreCategoryTileId,
} from "@/lib/store-category-assets";
import { resolveHomeBrowseContext } from "@/server/queries/browse-location";
import { getProductsByAisleNearCustomer } from "@/server/queries/products";
import type { NearbyMerchant } from "@/server/queries/merchants";
import { homeShell } from "@/lib/home-layout";

/** Ranks the real nearby merchants who have at least one matching product,
 * by how many of their own products match this category — genuine
 * "strong in this category" ordering, not a fabricated score. */
function rankMerchantsByCategoryStrength(
  products: { merchant_id: string }[],
  nearbyMerchants: NearbyMerchant[]
): CategoryStrongMerchant[] {
  const countByMerchant = new Map<string, number>();
  for (const product of products) {
    countByMerchant.set(
      product.merchant_id,
      (countByMerchant.get(product.merchant_id) ?? 0) + 1
    );
  }

  const merchantById = new Map(nearbyMerchants.map((m) => [m.id, m]));

  return Array.from(countByMerchant.entries())
    .map(([merchantId, categoryProductCount]) => {
      const merchant = merchantById.get(merchantId);
      return merchant ? { ...merchant, categoryProductCount } : null;
    })
    .filter((m): m is CategoryStrongMerchant => m !== null)
    .sort((a, b) => b.categoryProductCount - a.categoryProductCount);
}

export default async function StoreCategoryBrowsePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; categorySlug: string }>;
  searchParams: Promise<{ addressId?: string }>;
}) {
  const { locale, categorySlug } = await params;
  const { addressId } = await searchParams;
  const ar = locale === "ar";

  if (!isStoreCategoryTileId(categorySlug) || categorySlug === "new" || categorySlug === "offers") {
    notFound();
  }

  const tile = getStoreCategoryTile(categorySlug);
  const categoryName = ar ? tile.name_ar : tile.name_en;

  const { location, isPreview, nearbyMerchants } =
    await resolveHomeBrowseContext(addressId);

  const products = await getProductsByAisleNearCustomer(
    location.lat,
    location.lng,
    locale,
    categorySlug,
    nearbyMerchants
  );

  const strongMerchants = rankMerchantsByCategoryStrength(products, nearbyMerchants);

  return (
    <div className={`${homeShell} flex flex-col gap-4`}>
      <HomeSectionHeading
        title={categoryName}
        subtitle={
          strongMerchants.length > 0
            ? ar
              ? `${strongMerchants.length} بقالة قريبة تتوفر لديها هذا القسم`
              : `${strongMerchants.length} nearby baqala${strongMerchants.length === 1 ? "" : "s"} carry this`
            : undefined
        }
      />

      {isPreview && (
        <p className="-mt-2 text-sm font-medium text-ajeeb-muted">
          {ar
            ? "معاينة الرياض — حدد موقعك لرؤية ما يتوفر بالضبط قريباً منك."
            : "Riyadh preview — set your location to see exactly what's near you."}
        </p>
      )}

      {strongMerchants.length === 0 ? (
        <CustomerEmptyPanel
          icon={<BagIcon className="h-7 w-7" />}
          title={
            ar
              ? "لا توجد بقالات تتوفر لديها هذا القسم قريباً منك حالياً"
              : "No baqalas near you carry this category right now"
          }
          action={
            <Link
              href={`/${locale}/stores`}
              className="inline-flex min-h-11 items-center rounded-full bg-ajeeb px-5 py-2.5 text-sm font-bold text-white hover:bg-ajeeb-deep"
            >
              {ar ? "تصفح البقالات" : "Browse baqalas"}
            </Link>
          }
        />
      ) : (
        <CategoryBaqalaDiscovery
          locale={locale}
          merchants={strongMerchants}
          categorySlug={categorySlug}
          searchTerm={getCategorySearchTerm(categorySlug, locale)}
          addressId={location.selector}
        />
      )}
    </div>
  );
}
