"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CloseIcon, OrdersIcon } from "@/components/ajeeb/icons";
import { homeCard } from "@/lib/home-layout";

export function OrderPlacedBanner({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const searchParams = useSearchParams();
  const router = useRouter();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (searchParams.get("placed") === "1") {
      setVisible(true);
    }
  }, [searchParams]);

  const dismiss = useCallback(() => {
    setVisible(false);
    const url = new URL(window.location.href);
    url.searchParams.delete("placed");
    router.replace(url.pathname + url.search, { scroll: false });
  }, [router]);

  if (!visible) return null;

  return (
    <div
      role="status"
      className={`${homeCard} border-ajeeb-green/30 bg-gradient-to-r from-ajeeb-green/10 to-ajeeb-lavender/60 p-4`}
    >
      <div className="flex items-start gap-3">
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-ajeeb-green text-white"
          aria-hidden
        >
          <OrdersIcon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-extrabold text-ajeeb-text">
            {ar ? "تم استلام طلبك" : "Order placed"}
          </p>
          <p className="mt-0.5 text-xs font-medium leading-relaxed text-ajeeb-muted">
            {ar
              ? "الطلب عند البقالة الآن. سنُبلغك عند القبول أو الرفض. الدفع عند الاستلام — نقداً أو شبكة."
              : "The super market has your order. We'll update you when they accept or reject it. Pay on delivery — cash or POS."}
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          className="touch-manipulation shrink-0 rounded-full p-1.5 text-ajeeb-muted transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:bg-white/80 [@media(hover:hover)_and_(pointer:fine)]:hover:text-ajeeb-text"
          aria-label={ar ? "إغلاق" : "Dismiss"}
        >
          <CloseIcon className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
