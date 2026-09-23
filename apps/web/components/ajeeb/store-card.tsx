import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import type { NearbyMerchant } from "@/server/queries/merchants";
import { withLocationSelector } from "@/lib/location/active-delivery";
import { formatMinimumOrder, formatSar } from "@/lib/utils";
import { homeCardHover } from "@/lib/home-layout";
import { resolveStoreCoverImage } from "@/lib/store-covers";
import { StarIcon } from "./icons";

type StoreCardMerchant = NearbyMerchant & {
  cover_image_url?: string | null;
};

export function StoreCard({
  locale,
  store,
  addressId,
  hrefOverride,
  badge,
}: {
  locale: string;
  store: StoreCardMerchant;
  addressId?: string | null;
  index?: number;
  /** Points the card at a more specific destination than the plain store
   * page — e.g. a category-filtered deep link from a category discovery rail. */
  hrefOverride?: string;
  /** Extra pill shown next to the Open/Closed badge — e.g. a real
   * "N items in this category" count. */
  badge?: ReactNode;
}) {
  const ar = locale === "ar";
  const name =
    ar && store.business_name_ar ? store.business_name_ar : store.business_name;
  const href = hrefOverride ?? withLocationSelector(`/${locale}/stores/${store.id}`, addressId);
  const eta = `${Math.max(10, store.avg_delivery_minutes - 10)}–${store.avg_delivery_minutes}`;
  const fee = Number(store.delivery_fee_sar);
  const rating = Number(store.rating ?? 0);
  const coverSrc = resolveStoreCoverImage(
    store.id,
    store.business_name,
    store.cover_image_url
  );
  const isRemoteCover = coverSrc.startsWith("http");

  return (
    <Link
      href={href}
      prefetch
      className={`group flex flex-col overflow-hidden rounded-[22px] border border-[#e1ddea] bg-white shadow-[0_8px_20px_rgba(54,13,105,.06)] ${homeCardHover}`}
    >
      <div className="relative h-32 w-full overflow-hidden bg-ajeeb-lavender sm:h-36 md:h-[168px]">
        <Image
          src={coverSrc}
          alt={name}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 20vw"
          className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          unoptimized={isRemoteCover}
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-black/10 to-transparent" />

        <span
          className={`absolute start-3 top-3 z-10 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm ${
            store.is_open ? "bg-ajeeb-green" : "bg-gray-500"
          }`}
        >
          {store.is_open ? (ar ? "مفتوح" : "Open") : ar ? "مغلق" : "Closed"}
        </span>
        {badge && (
          <span className="absolute end-3 top-3 z-10 rounded-full bg-ajeeb-deep px-2.5 py-1 text-[10px] font-bold text-white shadow-sm">
            {badge}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-base font-extrabold leading-tight text-ajeeb-text">{name}</h3>
          {rating > 0 && (
            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-ajeeb-lavender px-2 py-0.5 text-[11px] font-bold text-ajeeb">
              <StarIcon className="h-3 w-3" />
              {rating.toFixed(1)}
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2 text-xs font-semibold text-ajeeb-muted">
          <span className="rounded-lg bg-ajeeb-lavender/80 px-2 py-1">
            {Number(store.distance_km).toFixed(1)} {ar ? "كم" : "km"}
          </span>
          <span className="rounded-lg bg-ajeeb-lavender/80 px-2 py-1">
            {eta} {ar ? "د" : "min"}
          </span>
          <span className="rounded-lg bg-ajeeb-lavender/80 px-2 py-1">
            {fee === 0
              ? ar
                ? "توصيل مجاني"
                : "Free delivery"
              : formatSar(fee, ar ? "ar-SA" : "en-SA")}
          </span>
        </div>

        <div className="flex items-center justify-between text-xs font-semibold text-ajeeb-muted">
          <span>
            {formatMinimumOrder(
              Number(store.min_order_sar),
              ar ? "ar-SA" : "en-SA"
            )}
          </span>
          <span className="rounded-md bg-ajeeb-deep px-2 py-0.5 text-[10px] font-bold text-white">
            COD / POS
          </span>
        </div>

        <span className="mt-auto block w-full rounded-2xl bg-ajeeb py-2.5 text-center text-sm font-bold text-white transition-colors group-hover:bg-ajeeb-deep">
          {ar ? "تسوق الآن" : "Shop now"}
        </span>
      </div>
    </Link>
  );
}
