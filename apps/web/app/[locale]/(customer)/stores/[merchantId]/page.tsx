import Link from "next/link";
import { StoreBreadcrumb } from "@/components/ajeeb/store-detail/store-breadcrumb";
import { CustomerEmptyPanel } from "@/components/customer/customer-empty-panel";
import { StoreIcon } from "@/components/ajeeb/icons";
import { StoreHeader } from "@/components/ajeeb/store-detail/store-header";
import { StoreLocationBanners } from "@/components/ajeeb/store-detail/store-location-banners";
import { StoreLanding } from "@/components/customer/store-landing";
import { withStoreCategoryHrefs } from "@/lib/store-category-assets";
import { withLocationSelector } from "@/lib/location/active-delivery";
import { getStoreBrowseContext } from "@/server/queries/store-page";

export default async function StoreDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; merchantId: string }>;
  searchParams: Promise<{ addressId?: string }>;
}) {
  const { locale, merchantId } = await params;
  const { addressId } = await searchParams;
  const ar = locale === "ar";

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
  const backHref = withLocationSelector(`/${locale}/stores`, selector);

  const merchantMeta = {
    merchantId,
    merchantName: ctx.name,
    deliveryFeeSar: ctx.deliveryFee,
    minOrderSar: ctx.minOrder,
    freeDeliveryThresholdSar: ctx.freeThreshold,
  };

  return (
    <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-4 px-0 py-0 md:gap-8 md:px-2 md:py-4">
      <div className="hidden md:block">
        <StoreBreadcrumb
          locale={locale}
          storeName={ctx.name}
          storeType={ctx.storeType}
          selector={selector}
        />
      </div>

      <StoreHeader
        locale={locale}
        merchant={ctx.merchant}
        isOpen={ctx.isOpen}
        distanceKm={ctx.distanceKm}
        backHref={backHref}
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
        <StoreLanding
          locale={locale}
          categoryTiles={withStoreCategoryHrefs(
            ctx.categoryTiles,
            locale,
            merchantId,
            selector
          )}
          // Store landing shows a first-page-sized slice, not every product.
          // Some merchants carry thousands of SKUs (one demo store has
          // 2,490) — rendering all of them client-side was the real cause
          // of multi-second load and mobile lag on this page. Category
          // chips still route to /category/[slug], which uses the full
          // ctx.products server-side for accurate filtering — this slice
          // only bounds what actually renders on first paint.
          products={ctx.products.slice(0, 40)}
          merchantMeta={merchantMeta}
          allHref={withLocationSelector(
            `/${locale}/stores/${merchantId}`,
            selector
          )}
          selector={selector}
        />
      </div>
    </div>
  );
}
