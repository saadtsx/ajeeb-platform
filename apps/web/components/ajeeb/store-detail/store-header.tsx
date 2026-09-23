import Image from "next/image";
import Link from "next/link";
import { formatSar } from "@/lib/utils";
import { resolveStoreCoverImage } from "@/lib/store-covers";
import { ArrowIcon, BicycleIcon, StarIcon } from "../icons";

export type StoreHeaderMerchant = {
  id: string;
  business_name: string;
  business_name_ar: string | null;
  city: string;
  address_line: string | null;
  logo_url: string | null;
  rating: number | string | null;
  delivery_fee_sar: number | string;
  min_order_sar: number | string;
  free_delivery_threshold_sar?: number | string | null;
  avg_delivery_minutes: number | string;
  cover_image_url?: string | null;
  category?: {
    name_en: string;
    name_ar: string;
    slug: string;
  } | null;
};

export function StoreHeader({
  locale,
  merchant,
  isOpen,
  distanceKm,
  backHref,
}: {
  locale: string;
  merchant: StoreHeaderMerchant;
  isOpen: boolean;
  distanceKm?: number | null;
  backHref: string;
}) {
  const ar = locale === "ar";
  const sar = ar ? "ar-SA" : "en-SA";
  const name =
    ar && merchant.business_name_ar
      ? merchant.business_name_ar
      : merchant.business_name;
  const rating = Number(merchant.rating ?? 0);
  const fee = Number(merchant.delivery_fee_sar);
  const minOrder = Number(merchant.min_order_sar);
  const avgMinutes = Number(merchant.avg_delivery_minutes ?? 30);
  const eta = `${Math.max(10, avgMinutes - 10)}–${avgMinutes}`;
  const coverSrc = resolveStoreCoverImage(
    merchant.id,
    merchant.business_name,
    merchant.cover_image_url
  );
  const isRemoteCover = coverSrc.startsWith("http");

  const metaLine = (
    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-semibold sm:text-sm">
      {rating > 0 && (
        <span className="inline-flex items-center gap-1">
          <StarIcon className="h-3.5 w-3.5 shrink-0" />
          {rating.toFixed(1)}
        </span>
      )}
      {rating > 0 && <span aria-hidden>·</span>}
      <span className="inline-flex items-center gap-1">
        <BicycleIcon className="h-3.5 w-3.5 shrink-0" />
        {eta} {ar ? "د" : "min"}
      </span>
      <span aria-hidden>·</span>
      <span>
        {fee === 0
          ? ar
            ? "توصيل مجاني"
            : "Free delivery"
          : `${ar ? "توصيل" : "SAR"} ${formatSar(fee, sar).replace(/[^\d.]/g, "")} ${ar ? "" : "delivery"}`}
      </span>
      {distanceKm != null && (
        <>
          <span aria-hidden>·</span>
          <span>
            {distanceKm.toFixed(1)} {ar ? "كم" : "km"}
          </span>
        </>
      )}
      <span aria-hidden>·</span>
      <span>
        {ar ? "الحد الأدنى" : "Min. order"} {formatSar(minOrder, sar)}
      </span>
    </p>
  );

  return (
    <section className="relative w-full overflow-hidden md:rounded-[24px]">
      <div className="relative h-[196px] w-full bg-ajeeb-lavender sm:h-[220px] md:h-[240px]">
        <Image
          src={coverSrc}
          alt={name}
          fill
          priority
          sizes="(max-width: 1280px) 100vw, 1280px"
          className="object-cover"
          unoptimized={isRemoteCover}
        />
        {/* Mobile: name + meta overlaid on the image with a scrim. */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent md:hidden" />

        <Link
          href={backHref}
          aria-label={ar ? "رجوع" : "Back"}
          className="absolute start-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 text-ajeeb-text shadow-md backdrop-blur-sm transition-colors hover:bg-white md:hidden"
        >
          <ArrowIcon className="h-4 w-4 rtl:rotate-180" />
        </Link>

        <span
          className={`absolute end-4 top-4 z-10 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-white shadow-sm ${
            isOpen ? "bg-ajeeb-green" : "bg-gray-500"
          }`}
        >
          {isOpen ? (ar ? "مفتوح" : "Open") : ar ? "مغلق" : "Closed"}
        </span>

        <div className="absolute inset-x-0 bottom-0 z-10 p-4 text-white sm:p-5 md:hidden">
          <h1 className="line-clamp-1 text-xl font-extrabold leading-tight sm:text-2xl">
            {name}
          </h1>
          <div className="mt-1 text-white/90">{metaLine}</div>
        </div>
      </div>

      {/* Desktop: name + meta sit below the image as a plain block. */}
      <div className="hidden md:block md:pt-4">
        <h1 className="text-2xl font-extrabold leading-tight text-ajeeb-text lg:text-[1.65rem]">
          {name}
        </h1>
        <div className="mt-1.5 text-ajeeb-muted">{metaLine}</div>
      </div>
    </section>
  );
}
