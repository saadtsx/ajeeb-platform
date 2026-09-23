import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import {
  greetingKeyForRiyadhHour,
  resolveHeroArtworkForRiyadh,
} from "@/lib/home-hero-artwork";
import { OffersPercentBrandIcon } from "./brand-icon";
import { HomeAddressCompact, HomepageSearchPill } from "./homepage-mobile-fold-chrome";
import { NavbarLocationDropdown } from "@/components/customer/navbar-location-dropdown";
import type { CustomerAddressRow } from "@/server/queries/addresses";

export function HomeHero({
  locale,
  addresses,
  isLoggedIn,
  nearbyCount,
  deliveryArea,
  isPreview,
  avgMinutes,
  anyOpen,
}: {
  locale: string;
  addresses: CustomerAddressRow[];
  isLoggedIn: boolean;
  nearbyCount: number;
  deliveryArea: string | null;
  isPreview: boolean;
  avgMinutes: number | null;
  anyOpen: boolean;
}) {
  return (
    <div className="relative w-full">
      <HomeHeroBanner
        locale={locale}
        addresses={addresses}
        isLoggedIn={isLoggedIn}
        nearbyCount={nearbyCount}
        deliveryArea={deliveryArea}
        isPreview={isPreview}
        avgMinutes={avgMinutes}
        anyOpen={anyOpen}
      />
    </div>
  );
}

async function HomeHeroBanner({
  locale,
  addresses,
  isLoggedIn,
  nearbyCount,
  deliveryArea,
  isPreview,
  avgMinutes,
  anyOpen,
}: {
  locale: string;
  addresses: CustomerAddressRow[];
  isLoggedIn: boolean;
  nearbyCount: number;
  deliveryArea: string | null;
  isPreview: boolean;
  avgMinutes: number | null;
  anyOpen: boolean;
}) {
  const ar = locale === "ar";
  const t = await getTranslations({ locale, namespace: "home" });
  const greeting = t(greetingKeyForRiyadhHour());
  const heroArtwork = resolveHeroArtworkForRiyadh();
  const dayName = new Intl.DateTimeFormat(ar ? "ar-SA" : "en-US", {
    timeZone: "Asia/Riyadh",
    weekday: "long",
  }).format(new Date());

  return (
    <>
      {/* Mobile hero — full-bleed background photo + gradient overlay */}
      <section
        className="relative overflow-hidden rounded-bl-[26px] rounded-br-[26px] px-5 pb-[22px] pt-[58px] md:hidden"
        aria-label={t("heroTitle1")}
      >
        <Image
          src={heroArtwork}
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover opacity-[.55]"
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(150deg,#3e0a7b,#5607a8 60%,#7124c8)",
            opacity: 0.82,
          }}
          aria-hidden
        />

        <div className="relative z-10 flex items-start justify-between gap-3">
          <HomeAddressCompact
            locale={locale}
            addresses={addresses}
            isLoggedIn={isLoggedIn}
            nearbyCount={nearbyCount}
            deliveryArea={deliveryArea}
            isPreview={isPreview}
          />
          <Link
            href={`/${locale}/stores`}
            aria-label={t("offersLabel")}
            className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[14px] border border-white/30 bg-white/15 text-white backdrop-blur-sm transition-colors hover:bg-white/25"
          >
            <OffersPercentBrandIcon className="h-5 w-5" />
          </Link>
        </div>

        <p className="relative z-10 mt-[10px] text-[13.5px] font-medium text-white/90">
          {greeting}
        </p>

        <div className="relative z-10 mt-[14px]">
          <HomepageSearchPill locale={locale} />
        </div>
      </section>

      {/* Desktop hero — split card */}
      <section
        className="relative hidden overflow-hidden rounded-[28px] shadow-[0_18px_44px_rgba(54,13,105,.22)] md:grid md:min-h-[330px] md:grid-cols-2"
        aria-label={t("heroTitle1")}
      >
        <div
          className="relative flex flex-col justify-center gap-[18px] px-[46px] py-11 text-white"
          style={{
            background: "linear-gradient(110deg,#2e104f,#4d118f 58%,#7124c8)",
          }}
        >
          <div className="flex items-center gap-3">
            <NavbarLocationDropdown
              locale={locale}
              addresses={addresses}
              isLoggedIn={isLoggedIn}
              nearbyCount={nearbyCount}
              deliveryArea={deliveryArea}
              isPreview={isPreview}
            />
            <span className="shrink-0 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white">
              {dayName}
            </span>
          </div>

          <h1 className="text-[42px] font-bold leading-[1.18] tracking-tight">
            <span className="block">{t("heroTitle1")}</span>
            <span className="block text-white/90">{t("heroTitle2")}</span>
          </h1>

          <p className="max-w-[420px] text-base font-light leading-snug text-white/86">
            {t("heroSubtitle")}
          </p>

          <div className="flex items-center gap-3">
            <Link
              href={`/${locale}/stores`}
              className="rounded-2xl bg-white px-5 py-3 text-sm font-bold text-[#5607a8] transition-transform active:scale-[0.98]"
            >
              {t("baqalasNearYouCta")}
            </Link>
            <Link
              href={`/${locale}/stores`}
              className="rounded-2xl border border-white/50 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-white/10"
            >
              {t("offersLabel")}
            </Link>
          </div>

          <p className="text-[13.5px] font-medium text-white/75">
            {t("payOnDeliveryNote")}
          </p>
        </div>

        <div className="relative">
          <Image
            src={heroArtwork}
            alt=""
            fill
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-cover object-[center_20%] rtl:scale-x-[-1]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent" />

          {avgMinutes ? (
            <div className="absolute bottom-5 end-5 rounded-2xl bg-white px-4 py-3 shadow-[0_10px_28px_rgba(54,13,105,.22)]">
              <p className="text-xs font-semibold text-[#6b6480]">
                {t("arrivingIn")}
              </p>
              <p className="text-[28px] font-bold leading-tight text-[#1e1a28]">
                {t("deliveryTimeValue", { minutes: avgMinutes })}
              </p>
              {!anyOpen && (
                <p className="mt-0.5 text-[11px] font-bold text-gray-500">
                  {t("noBaqalasOpenNow")}
                </p>
              )}
            </div>
          ) : null}
        </div>
      </section>
    </>
  );
}
