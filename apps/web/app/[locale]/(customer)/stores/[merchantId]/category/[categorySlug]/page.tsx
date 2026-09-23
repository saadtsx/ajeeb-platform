import Link from "next/link";
import { notFound } from "next/navigation";
import { StoreBreadcrumb } from "@/components/ajeeb/store-detail/store-breadcrumb";
import { CustomerEmptyPanel } from "@/components/customer/customer-empty-panel";
import { StoreIcon } from "@/components/ajeeb/icons";
import { StoreHeader } from "@/components/ajeeb/store-detail/store-header";
import { StoreLocationBanners } from "@/components/ajeeb/store-detail/store-location-banners";
import { StoreCategoryBrowse } from "@/components/customer/store-category-browse";
import {
  filterProductsByTile,
  getStoreCategoryTile,
  isStoreCategoryTileId,
} from "@/lib/store-category-assets";
import { withLocationSelector } from "@/lib/location/active-delivery";
import { getStoreBrowseContext } from "@/server/queries/store-page";

export default async function StoreCategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; merchantId: string; categorySlug: string }>;
  searchParams: Promise<{ addressId?: string; q?: string }>;
}) {
  const { locale, merchantId, categorySlug } = await params;
  const { addressId, q } = await searchParams;
  const ar = locale === "ar";

  if (!isStoreCategoryTileId(categorySlug)) {
    notFound();
  }

  const ctx = await getStoreBrowseContext(merchantId, locale, addressId);
  if (!ctx) {
    return (
      <div className="mx-auto max-w-xl">
        <CustomerEmptyPanel
          icon={<StoreIcon className="h-7 w-7" />}
          title={ar ? "المتجر غير موجود" : "Store not found"}
          action={
            <Link
              href={withLocationSelector(`/${locale}/stores`, addressId)}
              className="inline-flex rounded-2xl bg-ajeeb px-5 py-2.5 text-sm font-bold text-white hover:bg-ajeeb-deep"
            >
              {ar ? "تصفح المتاجر" : "Browse stores"}
            </Link>
          }
        />
      </div>
    );
  }

  const selector = ctx.selector;
  const tile = getStoreCategoryTile(categorySlug);
  const categoryName = ar ? tile.name_ar : tile.name_en;
  const slugMap = new Map(Object.entries(ctx.categorySlugById));
  const categoryProducts = filterProductsByTile(ctx.products, categorySlug, slugMap);

  const storeHref = withLocationSelector(`/${locale}/stores/${merchantId}`, selector);

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-4 px-0 py-0 md:gap-8 md:px-2 md:py-4">
      <div className="hidden md:block">
        <StoreBreadcrumb
          locale={locale}
          storeName={ctx.name}
          storeType={ctx.storeType}
          storeHref={storeHref}
          categoryName={categoryName}
          selector={selector}
        />
      </div>

      <StoreHeader
        locale={locale}
        merchant={ctx.merchant}
        isOpen={ctx.isOpen}
        distanceKm={ctx.distanceKm}
        backHref={storeHref}
      />

      <div className="px-4 md:px-0">
        <StoreLocationBanners
          locale={locale}
          merchantId={merchantId}
          isPreviewMode={ctx.isPreview}
          orderingDisabled={ctx.orderingDisabled}
          selector={selector}
        />
      </div>

      <div className="px-4 pb-6 md:px-0">
        <StoreCategoryBrowse
          locale={locale}
          merchantId={merchantId}
          merchantName={ctx.name}
          categoryTiles={ctx.categoryTiles}
          activeCategoryId={categorySlug}
          products={categoryProducts}
          deliveryFeeSar={ctx.deliveryFee}
          minOrderSar={ctx.minOrder}
          freeDeliveryThresholdSar={ctx.freeThreshold}
          orderingDisabled={ctx.orderingDisabled}
          addressId={selector}
          initialSearch={q}
        />
      </div>
    </div>
  );
}
