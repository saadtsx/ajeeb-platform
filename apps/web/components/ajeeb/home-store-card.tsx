"use client";

import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { NearbyMerchant } from "@/server/queries/merchants";
import { withLocationSelector } from "@/lib/location/active-delivery";
import { formatSar } from "@/lib/utils";
import { resolveStoreCoverImage } from "@/lib/store-covers";
import { BicycleIcon, ChevronIcon, StarIcon } from "./icons";

type HomeStoreCardMerchant = NearbyMerchant & {
  cover_image_url?: string | null;
};

export function HomeStoreCard({
  locale,
  store,
  addressId,
}: {
  locale: string;
  store: HomeStoreCardMerchant;
  addressId?: string | null;
}) {
  const t = useTranslations("home");
  const ar = locale === "ar";
  const name =
    ar && store.business_name_ar ? store.business_name_ar : store.business_name;
  const href = withLocationSelector(`/${locale}/stores/${store.id}`, addressId);
  const fee = Number(store.delivery_fee_sar);
  const rating = Number(store.rating ?? 0);
  const minutes = Number(store.avg_delivery_minutes);
  const category =
    ar && store.category_name_ar
      ? store.category_name_ar
      : store.category_name_en;
  const coverSrc = resolveStoreCoverImage(
    store.id,
    store.business_name,
    store.cover_image_url
  );
  const isRemoteCover = coverSrc.startsWith("http");

  const feeLabel =
    fee === 0
      ? ar
        ? "توصيل مجاني"
        : "Free delivery"
      : formatSar(fee, ar ? "ar-SA" : "en-SA");

  return (
    <Link
      href={href}
      className="group relative flex gap-3 overflow-hidden rounded-[22px] border border-[#e1ddea] bg-white p-3 pe-10 shadow-[0_8px_20px_rgba(54,13,105,.06)] transition-shadow hover:shadow-[0_8px_24px_rgba(108,43,217,0.08)]"
    >
      <div className="relative min-h-[132px] w-[42%] max-w-[132px] shrink-0 self-stretch overflow-hidden rounded-2xl bg-ajeeb-lavender">
        <Image
          src={coverSrc}
          alt={name}
          fill
          sizes="(max-width: 767px) 42vw, 132px"
          className="object-cover"
          unoptimized={isRemoteCover}
        />
        <span
          className={`absolute bottom-2 start-2 z-10 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm ${
            store.is_open ? "bg-ajeeb-green" : "bg-gray-500"
          }`}
        >
          {store.is_open ? t("open") : t("closed")}
        </span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {store.is_open && (
          <span className="text-[11px] font-bold leading-none text-ajeeb-green">
            {t("open")}
          </span>
        )}

        <h3 className="truncate text-[15px] font-extrabold leading-tight text-ajeeb-text">
          {name}
        </h3>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-semibold text-ajeeb-muted">
          {rating > 0 && (
            <span className="inline-flex items-center gap-0.5 text-ajeeb-green">
              <StarIcon className="h-3 w-3" />
              {rating.toFixed(1)}
            </span>
          )}
          <span>
            {Number(store.distance_km).toFixed(1)} {ar ? "كم" : "km"}
          </span>
          <span>{feeLabel}</span>
        </div>

        {category ? (
          <p className="truncate text-[11px] font-medium text-ajeeb-muted">
            {t("storeCategorySubtitle", {
              category,
              payment: t("payAtDoor"),
            })}
          </p>
        ) : (
          <p className="truncate text-[11px] font-medium text-ajeeb-muted">
            {t("payAtDoor")}
          </p>
        )}

        <p className="truncate text-[11px] font-medium text-ajeeb-muted">
          {t("minOrderLabel", {
            amount: formatSar(Number(store.min_order_sar), ar ? "ar-SA" : "en-SA"),
          })}
        </p>

        {minutes > 0 && (
          <div className="mt-auto inline-flex w-fit items-center gap-1.5 rounded-full bg-ajeeb-lavender/70 px-2.5 py-1 text-ajeeb-text">
            <BicycleIcon className="h-3.5 w-3.5 shrink-0 text-ajeeb" />
            <span className="truncate text-[11px] font-extrabold leading-none text-ajeeb">
              {t("deliveryTimeValue", { minutes })}
            </span>
          </div>
        )}
      </div>

      <span
        className="absolute end-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-ajeeb-lavender text-ajeeb transition-colors group-hover:bg-ajeeb group-hover:text-white"
        aria-hidden
      >
        <ChevronIcon className="h-4 w-4 rtl:rotate-180" />
      </span>
    </Link>
  );
}
