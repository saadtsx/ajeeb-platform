"use client";

import { useState, useTransition } from "react";
import { setCookieConsentAction } from "@/server/actions/cookie-consent";
import type { CookieConsentDecision } from "@/lib/cookie-consent";

/** Shown once, only when no consent decision is stored yet. The decision is
 * persisted server-side as a plain httpOnly cookie (no sensitive data, no
 * separate storage system) so it survives across visits and devices tied to
 * the same cookie jar. Never gates essential shopping (cart/checkout/search
 * all work before a decision is made) — it only distinguishes necessary app
 * state from optional analytics/preference cookies for whenever those are
 * added. */
export function CookieConsentBanner({
  locale,
  initialConsent,
}: {
  locale: string;
  initialConsent: CookieConsentDecision | null;
}) {
  const ar = locale === "ar";
  const [dismissed, setDismissed] = useState(initialConsent !== null);
  const [isPending, startTransition] = useTransition();

  if (dismissed) return null;

  function decide(decision: CookieConsentDecision) {
    setDismissed(true);
    startTransition(async () => {
      await setCookieConsentAction(decision);
    });
  }

  return (
    <div
      role="region"
      aria-label={ar ? "إعدادات ملفات تعريف الارتباط" : "Cookie settings"}
      className="fixed inset-x-0 bottom-0 z-[60] border-t border-ajeeb-border bg-white/98 px-4 py-4 shadow-[0_-8px_24px_rgba(54,13,105,.10)] backdrop-blur-sm sm:px-6"
    >
      <div className="mx-auto flex max-w-5xl flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <p className="text-sm font-medium leading-relaxed text-ajeeb-text">
          {ar
            ? "نستخدم ملفات تعريف ارتباط ضرورية لتشغيل السلة والطلبات وتسجيل الدخول. بموافقتك، نستخدم أيضاً ملفات اختيارية لتحسين التجربة."
            : "We use necessary cookies to run your cart, orders, and sign-in. With your consent, we also use optional cookies to improve the experience."}
        </p>
        <div className="flex w-full shrink-0 gap-2 sm:w-auto">
          <button
            type="button"
            disabled={isPending}
            onClick={() => decide("necessary")}
            className="flex-1 rounded-full border border-ajeeb-border bg-white px-4 py-2.5 text-sm font-bold text-ajeeb-text transition-colors hover:bg-ajeeb-lavender disabled:opacity-60 sm:flex-none"
          >
            {ar ? "الضروري فقط" : "Necessary only"}
          </button>
          <button
            type="button"
            disabled={isPending}
            onClick={() => decide("all")}
            className="flex-1 rounded-full bg-ajeeb px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-ajeeb-deep disabled:opacity-60 sm:flex-none"
          >
            {ar ? "قبول الكل" : "Accept all"}
          </button>
        </div>
      </div>
    </div>
  );
}
