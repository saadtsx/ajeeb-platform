import { Suspense } from "react";
import Link from "next/link";
import { resolveStoresBrowseContext } from "@/server/queries/browse-location";
import { getActiveShopTypes } from "@/server/queries/shop-types";
import { StoreCard } from "@/components/ajeeb/store-card";
import { ShopTypeScroller } from "@/components/ajeeb/shop-type-scroller";
import { ProductRail } from "@/components/ajeeb/product-rail";
import { HomeSectionHeading } from "@/components/ajeeb/home-section-heading";
import { BakalasNearYouMobileList } from "@/components/ajeeb/bakalas-near-you-mobile-list";
import { PinIcon } from "@/components/ajeeb/icons";
import { CustomerEmptyPanel } from "@/components/customer/customer-empty-panel";
import { storeMatchesSearchQuery } from "@/lib/search/match";
import { storeMatchesShopType } from "@/lib/merchants/shop-type-match";
import { searchNearbyProducts } from "@/server/queries/products";
import { searchProductNames } from "@/server/queries/search-suggestions";
import { homeShell } from "@/lib/home-layout";
import { StoresSearchRefine } from "@/components/ajeeb/stores-search-refine";

export default async function StoresPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ addressId?: string; shopType?: string; q?: string }>;
}) {
  const { locale } = await params;
  const filters = await searchParams;
  const hasQuery = Boolean(filters.q?.trim());

  return (
    <div className={`${homeShell} flex w-full flex-col gap-6`}>
      <div className="flex flex-col gap-3">
        <div className="md:hidden">
          <Suspense
            fallback={
              <div
                className="h-12 animate-pulse rounded-full bg-ajeeb-lavender/70"
                aria-hidden
              />
            }
          >
            <StoresSearchRefine locale={locale} initialQuery={filters.q ?? ""} />
          </Suspense>
        </div>
        <Suspense fallback={<StoresFeedSkeleton hasQuery={hasQuery} />}>
          <StoresFeed locale={locale} filters={filters} />
        </Suspense>
      </div>
    </div>
  );
}

async function StoresFeed({
  locale,
  filters,
}: {
  locale: string;
  filters: { addressId?: string; shopType?: string; q?: string };
}) {
  const { addressId, shopType, q } = filters;
  const ar = locale === "ar";

  const [browse, shopTypes] = await Promise.all([
    resolveStoresBrowseContext(addressId),
    getActiveShopTypes(),
  ]);

  const { location, isPreview, nearbyMerchants, discoveryError } = browse;
  const allStores = discoveryError ? [] : nearbyMerchants;

  const query = q?.trim() ?? "";
  const productSearch =
    query && !discoveryError
      ? await searchNearbyProducts(
          location.lat,
          location.lng,
          locale,
          query,
          24,
          allStores
        )
      : { ok: true as const, products: [] };
  const searchFailed = Boolean(query) && !productSearch.ok;
  const matchingProducts = productSearch.ok ? productSearch.products : [];
  const productMerchantIds = new Set(matchingProducts.map((p) => p.merchant_id));

  const stores = allStores.filter((s) => {
    if (shopType && !storeMatchesShopType(s, shopType)) return false;
    if (!query) return true;
    return storeMatchesSearchQuery(s, query) || productMerchantIds.has(s.id);
  });

  const catalogHint =
    query &&
    !discoveryError &&
    !searchFailed &&
    matchingProducts.length === 0 &&
    stores.length === 0
      ? await searchProductNames(query, locale, 1)
      : null;
  const catalogMayExist = catalogHint?.ok === true && catalogHint.names.length > 0;

  const productItems = matchingProducts.map((p) => ({
    product: p,
    merchant: {
      merchantId: p.merchant_id,
      merchantName: p.merchant_name,
      deliveryFeeSar: p.delivery_fee_sar,
      minOrderSar: p.min_order_sar,
      freeDeliveryThresholdSar: p.free_delivery_threshold_sar,
      isOpen: p.is_open,
      distanceKm: p.distance_km,
      avgDeliveryMinutes: p.avg_delivery_minutes,
    },
  }));

  const activeShopType = shopTypes.find((type) => type.slug === shopType);

  const pageTitle = query
    ? ar
      ? "نتائج البحث"
      : "Search results"
    : activeShopType
    ? ar
      ? activeShopType.name_ar
      : activeShopType.name_en
    : isPreview
      ? ar
        ? "الأكثر شعبية في الرياض"
        : "Popular in Riyadh"
      : ar
        ? "المتاجر القريبة منك"
        : "Stores near you";

  const shoppingHref = `/${locale}`;
  const locationHref = `/${locale}/select-location?returnTo=${encodeURIComponent(`/${locale}/stores`)}`;
  const nearbyParams = new URLSearchParams();
  if (addressId) nearbyParams.set("addressId", addressId);
  if (shopType) nearbyParams.set("shopType", shopType);
  const nearbyHref = `/${locale}/stores${nearbyParams.toString() ? `?${nearbyParams}` : ""}`;
  const retryParams = new URLSearchParams(nearbyParams);
  if (query) retryParams.set("q", query);
  const retryHref = `/${locale}/stores${retryParams.toString() ? `?${retryParams}` : ""}`;
  const emptyFilterMessage = query
    ? ar
      ? "لا توجد بقالات مفتوحة تطابق هذا البحث. جرّب «الكل» لإظهار المتاجر المغلقة."
      : "No open super markets match this search. Try All to include closed stores."
    : ar
      ? "لا توجد متاجر تطابق هذا التصفية."
      : "No stores match this filter.";

  return (
    <>
      <header>
        <HomeSectionHeading title={pageTitle} />
        {isPreview ? (
          <div className="mt-1 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ajeeb-border/70 bg-ajeeb-lavender/60 px-4 py-3">
            <p className="text-sm font-medium text-ajeeb-text">
              {ar
                ? "معاينة لمتاجر الرياض. حدد موقع التوصيل للتأكد من التوفر في منطقتك."
                : "Previewing Riyadh stores. Set your delivery location to confirm accurate availability."}
            </p>
            <Link
              href={locationHref}
              className="shrink-0 rounded-full bg-ajeeb px-4 py-2 text-xs font-bold text-white hover:bg-ajeeb-deep"
            >
              {ar ? "حدد الموقع" : "Set location"}
            </Link>
          </div>
        ) : (
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm font-medium text-ajeeb-muted">
            <PinIcon className="h-3.5 w-3.5 shrink-0 text-ajeeb" />
            <span className="min-w-0 truncate">
              {location.label || `${location.lat.toFixed(3)}, ${location.lng.toFixed(3)}`}
            </span>
            <span aria-hidden>·</span>
            <Link
              href={locationHref}
              className="font-bold text-ajeeb hover:underline"
            >
              {ar ? "تغيير الموقع" : "Change location"}
            </Link>
          </p>
        )}
        {q ? (
          <p className="mt-2 hidden text-sm font-semibold text-ajeeb-muted md:block">
            {ar ? `نتائج البحث عن "${q}"` : `Results for "${q}"`}{" "}
            <Link href={nearbyHref} className="font-bold text-ajeeb hover:underline">
              {ar ? "مسح" : "Clear"}
            </Link>
          </p>
        ) : null}
      </header>

      <ShopTypeScroller locale={locale} shopTypes={shopTypes} active={shopType} />

      {discoveryError ? (
        <CustomerEmptyPanel
          icon={<PinIcon className="h-7 w-7" />}
          title={ar ? "تعذر تحميل المتاجر القريبة." : "Couldn’t load nearby stores."}
          description={
            ar
              ? "حدث خطأ أثناء التحقق من نطاق التوصيل. حاول مرة أخرى."
              : "Something went wrong while checking delivery coverage. Try again."
          }
          action={
            <Link
              href={retryHref}
              className="inline-flex min-h-11 items-center rounded-full bg-ajeeb px-5 py-2.5 text-sm font-bold text-white hover:bg-ajeeb-deep"
            >
              {ar ? "إعادة المحاولة" : "Try again"}
            </Link>
          }
        />
      ) : searchFailed ? (
        <CustomerEmptyPanel
          icon={<PinIcon className="h-7 w-7" />}
          title={ar ? "تعذر تحميل نتائج البحث." : "Couldn’t load search results."}
          description={
            ar
              ? "حدث خطأ أثناء البحث. حاول مرة أخرى."
              : "Something went wrong while searching. Try again."
          }
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Link
                href={retryHref}
                className="inline-flex min-h-11 items-center rounded-full bg-ajeeb px-5 py-2.5 text-sm font-bold text-white hover:bg-ajeeb-deep"
              >
                {ar ? "إعادة المحاولة" : "Try again"}
              </Link>
              <Link
                href={nearbyHref}
                className="inline-flex min-h-11 items-center rounded-full border border-ajeeb-border bg-white px-5 py-2.5 text-sm font-bold text-ajeeb-text"
              >
                {ar ? "مسح البحث" : "Clear search"}
              </Link>
            </div>
          }
        />
      ) : (
        <>
      {productItems.length > 0 ? (
        <ProductRail
          locale={locale}
          title={ar ? "منتجات مطابقة" : "Matching products"}
          items={productItems}
          addressId={location.selector}
        />
      ) : null}

      {allStores.length === 0 ? (
        <CustomerEmptyPanel
          icon={<PinIcon className="h-7 w-7" />}
          title={
            ar
              ? "لا توجد متاجر مطابقة في نطاق التوصيل."
              : "No matching stores in delivery range."
          }
          description={
            ar
              ? "غيّر موقعك لعرض البقالات القريبة."
              : "Change your location to see nearby super markets."
          }
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              {query ? (
                <Link
                  href={nearbyHref}
                  className="inline-flex min-h-11 items-center rounded-full border border-ajeeb-border bg-white px-5 py-2.5 text-sm font-bold text-ajeeb-text"
                >
                  {ar ? "مسح البحث" : "Clear search"}
                </Link>
              ) : null}
              <Link
                href={locationHref}
                className="inline-flex min-h-11 items-center rounded-full bg-ajeeb px-5 py-2.5 text-sm font-bold text-white hover:bg-ajeeb-deep"
              >
                {ar ? "تغيير الموقع" : "Change location"}
              </Link>
            </div>
          }
        />
      ) : stores.length === 0 && productItems.length === 0 ? (
        <CustomerEmptyPanel
          icon={<PinIcon className="h-7 w-7" />}
          title={
            query
              ? catalogMayExist
                ? ar
                  ? "هذا المنتج غير متوفر لدى البقالات القريبة."
                  : "This item isn’t available from nearby super markets."
                : ar
                  ? "لا توجد منتجات أو متاجر مطابقة."
                  : "No matching products or stores."
              : ar
                ? "لا توجد متاجر مطابقة في نطاق التوصيل."
                : "No matching stores in delivery range."
          }
          description={
            query
              ? catalogMayExist
                ? ar
                  ? "غيّر موقعك، أو امسح البحث لتصفح البقالات القريبة."
                  : "Change location, or clear search to browse nearby super markets."
                : ar
                  ? "جرّب عبارة أخرى، أو امسح البحث لعرض البقالات القريبة."
                  : "Try another query, or clear search to browse nearby super markets."
              : ar
                ? "جرّب تصنيفاً آخر أو غيّر موقعك."
                : "Try another shop type or change your location."
          }
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              {query ? (
                <Link
                  href={nearbyHref}
                  className="inline-flex min-h-11 items-center rounded-full border border-ajeeb-border bg-white px-5 py-2.5 text-sm font-bold text-ajeeb-text"
                >
                  {ar ? "مسح البحث" : "Clear search"}
                </Link>
              ) : null}
              {shopType ? (
                <Link
                  href={shoppingHref}
                  className="inline-flex min-h-11 items-center rounded-full bg-ajeeb px-5 py-2.5 text-sm font-bold text-white hover:bg-ajeeb-deep"
                >
                  {ar ? "العودة للتسوق" : "Back to shopping"}
                </Link>
              ) : null}
              <Link
                href={locationHref}
                className={
                  shopType
                    ? "inline-flex min-h-11 items-center rounded-full border border-ajeeb-border bg-white px-5 py-2.5 text-sm font-bold text-ajeeb-text"
                    : "inline-flex min-h-11 items-center rounded-full bg-ajeeb px-5 py-2.5 text-sm font-bold text-white hover:bg-ajeeb-deep"
                }
              >
                {ar ? "تغيير الموقع" : "Change location"}
              </Link>
            </div>
          }
        />
      ) : stores.length > 0 ? (
        <div className="flex flex-col gap-3">
          {query && productItems.length > 0 ? (
            <h3 className="text-lg font-extrabold text-ajeeb-text">
              {ar ? "متاجر تبيع هذا" : "Stores that sell this"}
            </h3>
          ) : null}
          <BakalasNearYouMobileList
            locale={locale}
            stores={stores}
            addressId={location.selector}
            emptyMessage={emptyFilterMessage}
            initialFilter={query ? "all" : "open"}
            includeAllFilter
            stickyFilters
          />
          <div className="hidden grid-cols-1 gap-4 sm:grid-cols-2 md:grid md:grid-cols-3">
            {stores.map((s, i) => (
              <StoreCard
                key={s.id}
                locale={locale}
                store={s}
                addressId={location.selector}
                index={i}
              />
            ))}
          </div>
        </div>
      ) : null}
        </>
      )}
    </>
  );
}

function StoresFeedSkeleton({ hasQuery = false }: { hasQuery?: boolean }) {
  const label = hasQuery ? "Loading search results" : "Loading stores";
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label={label}>
      <div className="h-8 w-48 max-w-[70%] animate-pulse rounded-lg bg-ajeeb-lavender/70" />
      <div className="h-4 w-64 max-w-[80%] animate-pulse rounded-md bg-ajeeb-lavender/50" />
      {hasQuery ? (
        <div className="flex gap-3 overflow-hidden" aria-hidden>
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-44 w-32 shrink-0 animate-pulse rounded-3xl border border-ajeeb-border/70 bg-ajeeb-lavender/50"
            />
          ))}
        </div>
      ) : null}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="h-36 animate-pulse rounded-3xl border border-ajeeb-border/70 bg-ajeeb-lavender/50"
          />
        ))}
      </div>
    </div>
  );
}
