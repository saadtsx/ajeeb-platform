"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { STATE_ASSETS } from "@/lib/state-assets";
import { homeCard } from "@/lib/home-layout";
import { BicycleIcon } from "@/components/ajeeb/icons";
import { LottiePlayer } from "@/components/shared/lottie-player";
import {
  getOrderSummariesAction,
  type OrderConfirmationSummary,
} from "@/server/actions/orders";

type OrderConfirmationMomentProps = {
  locale: string;
  orderIds: string[];
  onNavigate: () => void;
  /** Fetched server-side as part of the checkout response itself — passing it
   * here avoids a second round trip just to populate this screen. */
  initialSummaries?: OrderConfirmationSummary[];
  variant?: "success" | "partial";
};

const fineHover =
  "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-deep";

/** Shown only after checkout returns real order ids. Persistent — the
 * customer chooses Track order / Back to home, no auto-redirect. */
export function OrderConfirmationMoment({
  locale,
  orderIds,
  onNavigate,
  initialSummaries,
  variant = "success",
}: OrderConfirmationMomentProps) {
  const ar = locale === "ar";
  const count = orderIds.length;
  const [summaries, setSummaries] = useState<OrderConfirmationSummary[] | null>(
    initialSummaries?.length ? initialSummaries : null
  );

  useEffect(() => {
    if (initialSummaries?.length) return;
    let cancelled = false;
    getOrderSummariesAction(orderIds).then((rows) => {
      if (!cancelled) setSummaries(rows);
    });
    return () => {
      cancelled = true;
    };
    // orderIds is a fresh array only once, right after a successful checkout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderIds.join(",")]);

  const title = ar ? "تم استلام طلبك" : "Order received";
  const subtitle =
    count > 1
      ? ar
        ? "كل بقالة تحضّر طلبها الآن — سنخبرك عند خروج كل سائق."
        : "Each baqala is preparing its order now — we'll ping you as each rider leaves."
      : ar
        ? "البقالة تحضّر طلبك الآن — سنخبرك عند خروج السائق"
        : "The baqala is preparing it now — we will ping you when the rider leaves";

  const single = count === 1 ? summaries?.[0] : null;
  const heroSrc = STATE_ASSETS.orderPartial;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-ajeeb-lavender/95 px-4 pb-[calc(4.25rem+env(safe-area-inset-bottom,0px))] pt-safe backdrop-blur-[2px] sm:items-center sm:px-6"
      role="status"
      aria-live="polite"
    >
      <div
        className={`${homeCard} animate-order-confirm-fade-up my-6 flex w-full max-w-sm flex-col items-center px-6 py-8 text-center sm:px-8 sm:py-10`}
      >
        {variant === "partial" ? (
          <span className="animate-order-confirm-pop relative h-24 w-24 shrink-0">
            <Image
              src={heroSrc}
              alt=""
              fill
              sizes="96px"
              className="object-contain"
              priority
            />
          </span>
        ) : (
          <LottiePlayer
            path="/lottie/order-confirmed.json"
            loop={false}
            className="h-28 w-28 shrink-0"
          />
        )}

        <p className="mt-3 text-xl font-extrabold text-ajeeb-text">{title}</p>
        <p className="mt-1.5 text-sm font-medium leading-snug text-ajeeb-muted">
          {subtitle}
        </p>

        {single ? (
          <div className={`mt-5 w-full ${homeCard} px-4 py-3`}>
            <p className="text-xs font-medium text-ajeeb-muted">
              {ar ? "رقم الطلب" : "Order number"}
            </p>
            <p className="mt-0.5 text-lg font-extrabold tabular-nums text-ajeeb-text">
              #{single.orderNumber}
            </p>
          </div>
        ) : count > 1 ? (
          <div className="mt-5 w-full text-start">
            <p className="mb-2 text-xs font-extrabold text-ajeeb-muted">
              {ar
                ? `${count} طلبات في هذه العملية`
                : `${count} orders in this checkout`}
            </p>
            <div className="flex flex-col gap-2">
              {summaries
                ? summaries.map((row) => (
                    <div
                      key={row.id}
                      className={`flex items-center gap-3 p-3 ${homeCard}`}
                    >
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ajeeb-lavender">
                        <BicycleIcon className="h-4 w-4 text-ajeeb" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-extrabold text-ajeeb-text">
                          {ar ? row.merchantNameAr : row.merchantName}
                        </p>
                        <p className="truncate text-xs font-medium text-ajeeb-muted">
                          #{row.orderNumber} ·{" "}
                          {row.hasDriver
                            ? ar
                              ? "السائق في الطريق"
                              : "Rider on the way"
                            : ar
                              ? "بانتظار قبول البقالة"
                              : "Waiting for the baqala to accept"}
                        </p>
                      </div>
                      {row.avgDeliveryMinutes ? (
                        <span className="shrink-0 rounded-full bg-ajeeb-lavender px-2.5 py-1 text-[11px] font-bold text-ajeeb">
                          {ar
                            ? `${row.avgDeliveryMinutes} د`
                            : `${row.avgDeliveryMinutes} min`}
                        </span>
                      ) : null}
                    </div>
                  ))
                : Array.from({ length: count }).map((_, i) => (
                    <div
                      key={i}
                      className={`skeleton-shimmer h-[52px] ${homeCard}`}
                      aria-hidden
                    />
                  ))}
            </div>
          </div>
        ) : null}

        <div className="mt-6 flex w-full flex-col gap-2.5">
          <button
            type="button"
            onClick={onNavigate}
            className={`touch-manipulation flex min-h-12 w-full items-center justify-center rounded-2xl bg-ajeeb text-sm font-bold text-white ${fineHover}`}
          >
            {ar ? "تتبع الطلب" : "Track order"}
          </button>
          <Link
            href={`/${locale}`}
            className="touch-manipulation flex min-h-12 w-full items-center justify-center rounded-2xl border border-ajeeb-border bg-white text-sm font-bold text-ajeeb-text [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-lavender/40"
          >
            {ar ? "العودة للرئيسية" : "Back to home"}
          </Link>
        </div>
      </div>
    </div>
  );
}
