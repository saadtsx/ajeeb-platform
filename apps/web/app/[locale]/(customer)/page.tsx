import { redirect } from "next/navigation";
import Link from "next/link";
import { HomeHero } from "@/components/ajeeb/home-hero";
import { DeliveryEtaCard } from "@/components/ajeeb/delivery-eta-card";
import { TrustStrip } from "@/components/ajeeb/trust-strip";
import { HomeCategoryRow } from "@/components/ajeeb/shop-type-scroller";
import { BakalasNearYou } from "@/components/ajeeb/bakalas-near-you";
import { TopPicksBaqalas } from "@/components/ajeeb/top-picks-baqalas";
import { PromoBanners } from "@/components/ajeeb/promo-banners";
import { PinIcon } from "@/components/ajeeb/icons";
import { CustomerEmptyPanel } from "@/components/customer/customer-empty-panel";
import { getSessionUser } from "@/lib/auth/get-session";
import { ROLE_HOME_PATH } from "@/lib/auth/roles";
import { resolveHomeBrowseContext } from "@/server/queries/browse-location";
import { getCustomerAddresses } from "@/server/queries/addresses";
import { homeShell } from "@/lib/home-layout";
import { HOME_CATEGORY_TILES } from "@/lib/home-category-tiles";

export default async function HomePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ addressId?: string }>;
}) {
  const { locale } = await params;
  const { addressId } = await searchParams;

  // Keep merchant/driver/admin on their dashboards across refresh; customers stay here.
  const session = await getSessionUser();
  if (session && session.role !== "customer") {
    const home = ROLE_HOME_PATH[session.role];
    redirect(home === "/" ? `/${locale}` : `/${locale}${home}`);
  }

  const [addresses, browse] = await Promise.all([
    session ? getCustomerAddresses() : Promise.resolve([]),
    resolveHomeBrowseContext(addressId),
  ]);

  const { location, isPreview, nearbyMerchants, discoveryError } = browse;
  const stores = discoveryError ? [] : nearbyMerchants;
  const ar = locale === "ar";

  const deliveryArea =
    !isPreview && location.areaLabel ? location.areaLabel : null;

  const openStores = stores.filter((s) => s.is_open);
  const anyOpen = openStores.length > 0;
  const avgMinutes = openStores.length
    ? Math.round(
        openStores.reduce((sum, s) => sum + Number(s.avg_delivery_minutes ?? 0), 0) /
          openStores.length
      )
    : null;

  return (
    <div className={`${homeShell} flex flex-col gap-6 md:gap-10`}>
      <div className="-mx-3 mb-0 w-[calc(100%+1.5rem)] max-w-none sm:-mx-6 sm:w-[calc(100%+3rem)] md:mx-0 md:mb-0 md:w-full">
        <HomeHero
          locale={locale}
          addresses={addresses}
          isLoggedIn={!!session}
          nearbyCount={stores.length}
          deliveryArea={deliveryArea}
          isPreview={isPreview}
          avgMinutes={avgMinutes}
          anyOpen={anyOpen}
        />
      </div>

      {!discoveryError && stores.length > 0 ? (
        <div className="md:hidden">
          <DeliveryEtaCard locale={locale} avgMinutes={avgMinutes} anyOpen={anyOpen} />
        </div>
      ) : null}

      <HomeCategoryRow
        locale={locale}
        tiles={HOME_CATEGORY_TILES}
        addressId={location.addressId}
      />

      {discoveryError ? (
        <CustomerEmptyPanel
          icon={<PinIcon className="h-7 w-7" />}
          title={ar ? "تعذر تحميل المتاجر القريبة." : "Couldn't load nearby stores."}
          description={
            ar
              ? "حدث خطأ أثناء التحقق من نطاق التوصيل. حاول مرة أخرى."
              : "Something went wrong while checking delivery coverage. Try again."
          }
          action={
            <Link
              href={`/${locale}`}
              className="inline-flex min-h-11 items-center rounded-full bg-ajeeb px-5 py-2.5 text-sm font-bold text-white hover:bg-ajeeb-deep"
            >
              {ar ? "إعادة المحاولة" : "Try again"}
            </Link>
          }
        />
      ) : (
        <>
          <BakalasNearYou
            locale={locale}
            location={location}
            stores={stores}
            isPreview={isPreview}
          />
          <TopPicksBaqalas
            locale={locale}
            stores={stores}
            addressId={location.selector}
          />
        </>
      )}

      <PromoBanners locale={locale} />

      <TrustStrip locale={locale} />
    </div>
  );
}
