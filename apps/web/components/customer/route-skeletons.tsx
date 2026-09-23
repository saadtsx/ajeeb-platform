"use client";

import type { ReactNode } from "react";
import { useParams } from "next/navigation";
import { homeCard, homeSectionTitle } from "@/lib/home-layout";
import { OrdersIcon } from "@/components/ajeeb/icons";

function useAr(): boolean {
  const params = useParams();
  const locale = Array.isArray(params?.locale) ? params.locale[0] : params?.locale;
  return locale === "ar";
}

function RouteStatus({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div
      className="mx-auto flex min-h-[calc(100dvh-12rem)] w-full max-w-3xl flex-col"
      aria-busy="true"
      aria-live="polite"
      role="status"
      aria-label={label}
    >
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export function OrdersRouteSkeleton({ compact = false }: { compact?: boolean }) {
  const ar = useAr();
  const label = ar ? "جاري تحميل الطلبات" : "Loading orders";

  const cards = (
    <div className="flex flex-col gap-3" aria-hidden>
      <div className={`${homeCard} h-36 skeleton-shimmer`} />
      <div className={`${homeCard} h-36 skeleton-shimmer`} />
    </div>
  );

  if (compact) {
    return (
      <div role="status" aria-busy="true" aria-live="polite" aria-label={label}>
        <span className="sr-only">{label}</span>
        {cards}
      </div>
    );
  }

  return (
    <RouteStatus label={label}>
      <div className={`${homeSectionTitle} mb-1 flex items-center gap-2`}>
        <OrdersIcon className="h-6 w-6 text-ajeeb" />
        <div className="skeleton-shimmer h-8 w-36 rounded-lg" aria-hidden />
      </div>
      <div className="mb-4 mt-1" aria-hidden>
        <div className="skeleton-shimmer h-4 w-64 max-w-[90%] rounded-md" />
      </div>
      <div className={`${homeCard} mb-4 h-12 skeleton-shimmer`} aria-hidden />
      {cards}
    </RouteStatus>
  );
}
