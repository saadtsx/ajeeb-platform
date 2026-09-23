"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { setDriverAvailabilityAction } from "@/server/actions/driver-shifts";
import {
  OFFLINE_REASON_PRESETS,
  formatOfflineReason,
} from "@/lib/drivers/status";
import { cn } from "@/lib/utils";

export function DriverStatusSwitch({
  locale,
  online,
  isAvailable,
  unavailableReason,
}: {
  locale: string;
  online: boolean;
  isAvailable: boolean;
  unavailableReason: string | null;
}) {
  const isAr = locale === "ar";
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showReasons, setShowReasons] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showReasons) return;
    function onDocClick(e: MouseEvent) {
      if (!panelRef.current?.contains(e.target as Node)) {
        setShowReasons(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [showReasons]);

  async function setOnline(next: boolean, reason?: string | null) {
    setLoading(true);
    const result = await setDriverAvailabilityAction(locale, next, reason);
    setLoading(false);
    if (!result?.error) {
      setShowReasons(false);
      router.refresh();
    }
  }

  const offlineLabel = formatOfflineReason(unavailableReason, isAr);

  if (online) {
    return (
      <div className="relative" ref={panelRef}>
        <button
          type="button"
          disabled={loading}
          onClick={() => setShowReasons((v) => !v)}
          className={cn(
            "inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-emerald-600 bg-emerald-500 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-600 disabled:opacity-60",
            showReasons && "ring-4 ring-emerald-200"
          )}
          aria-expanded={showReasons}
          aria-haspopup="listbox"
        >
          <span
            className="h-2.5 w-2.5 rounded-full bg-white shadow-inner"
            aria-hidden
          />
          {isAr ? "متصل" : "Online"}
        </button>

        {showReasons && (
          <div
            className="absolute end-0 top-full z-20 mt-2 w-56 overflow-hidden rounded-2xl border border-line bg-white shadow-lg"
            role="listbox"
          >
            <p className="border-b border-line bg-surface-alt px-3 py-2 text-xs font-bold text-ink-muted">
              {isAr ? "سبب عدم الاتصال" : "Go offline — pick a reason"}
            </p>
            <div className="p-2">
              {OFFLINE_REASON_PRESETS.map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  disabled={loading}
                  role="option"
                  className="flex w-full rounded-xl px-3 py-2.5 text-start text-sm font-semibold text-ink transition hover:bg-brand-light hover:text-brand disabled:opacity-60"
                  onClick={() => setOnline(false, preset.key)}
                >
                  {isAr ? preset.ar : preset.en}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={loading}
        onClick={() => setOnline(true)}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-red-600 bg-red-500 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-red-600 disabled:opacity-60"
      >
        <span
          className="h-2.5 w-2.5 rounded-full bg-white shadow-inner"
          aria-hidden
        />
        {isAr ? "غير متصل" : "Offline"}
      </button>
      {offlineLabel && (
        <p className="max-w-[12rem] truncate text-end text-xs font-medium text-ink-muted">
          {offlineLabel}
        </p>
      )}
    </div>
  );
}
