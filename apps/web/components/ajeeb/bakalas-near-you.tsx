import Link from "next/link";
import { getTranslations } from "next-intl/server";
import type { BrowseLocation } from "@/server/queries/browse-location";
import type { NearbyMerchant } from "@/server/queries/merchants";
import { HomeSectionHeading } from "./home-section-heading";
import { StoreListPrefetch } from "./store-list-prefetch";
import { NearbyBaqalasBody } from "./nearby-baqalas-body";
import { withLocationSelector } from "@/lib/location/active-delivery";

export async function BakalasNearYou({
  locale,
  location,
  stores,
  isPreview = false,
}: {
  locale: string;
  location: BrowseLocation;
  stores: NearbyMerchant[];
  isPreview?: boolean;
}) {
  const t = await getTranslations({ locale, namespace: "home" });

  const sectionTitle = isPreview ? t("popularInRiyadh") : t("baqalasNearYou");

  const subtitle = isPreview
    ? t("previewLocationHint")
    : location.areaLabel || undefined;

  const emptyFilterMessage = t("noStoresMatchFilter");

  return (
    <section className="w-full" aria-label={sectionTitle}>
      <HomeSectionHeading
        title={sectionTitle}
        subtitle={subtitle}
        href={withLocationSelector(`/${locale}/stores`, location.selector)}
        linkLabel={t("seeAll")}
        compactMobile
        hideSubtitleOnMobile
      />

      {isPreview && (
        <div className="mb-4 hidden flex-wrap items-center justify-between gap-3 rounded-2xl border border-ajeeb-border/70 bg-ajeeb-lavender/60 px-4 py-3 md:flex">
          <p className="text-sm font-medium text-ajeeb-text">
            {t("previewBanner")}
          </p>
          <Link
            href={`/${locale}/select-location`}
            className="shrink-0 rounded-full bg-ajeeb px-4 py-2 text-xs font-bold text-white hover:bg-ajeeb-deep"
          >
            {t("setLocation")}
          </Link>
        </div>
      )}

      {stores.length === 0 ? (
        <div className="rounded-3xl border border-ajeeb-border/70 bg-white px-6 py-10 text-center shadow-sm">
          <p className="text-sm font-bold text-ajeeb-text">{t("noStoresYet")}</p>
          <Link
            href={`/${locale}/select-location`}
            className="mt-4 inline-block rounded-2xl bg-ajeeb px-5 py-2.5 text-sm font-bold text-white hover:bg-ajeeb-deep"
          >
            {t("changeLocation")}
          </Link>
        </div>
      ) : (
        <>
          <StoreListPrefetch
            hrefs={stores.map((s) =>
              withLocationSelector(`/${locale}/stores/${s.id}`, location.selector)
            )}
          />
          <NearbyBaqalasBody
            locale={locale}
            stores={stores}
            addressId={location.selector}
            lat={location.lat}
            lng={location.lng}
            isPreview={isPreview}
            emptyFilterMessage={emptyFilterMessage}
          />
        </>
      )}
    </section>
  );
}
