"use client";

import { DRIVER_OFFLINE_STATUS_MODAL } from "@/lib/drivers/pickup-guard";

export function DriverOfflinePickupModal({
  locale,
  open,
  loading,
  onClose,
  onGoOnline,
}: {
  locale: string;
  open: boolean;
  loading?: boolean;
  onClose: () => void;
  onGoOnline: () => void;
}) {
  const ar = locale === "ar";

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center p-0 sm:items-center sm:p-4">
      <button
        type="button"
        aria-label={ar ? "إغلاق" : "Close"}
        className="absolute inset-0 animate-fade-in-backdrop bg-black/45 backdrop-blur-[1px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="driver-offline-pickup-title"
        className="relative z-10 w-full max-w-md animate-slide-up-sheet rounded-t-3xl border border-line bg-white p-6 shadow-2xl sm:rounded-3xl sm:animate-none"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute end-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-brand-light hover:text-ink"
          aria-label={ar ? "إغلاق" : "Close"}
        >
          ✕
        </button>

        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-100 text-xl">
          📴
        </div>

        <h2
          id="driver-offline-pickup-title"
          className="text-lg font-extrabold text-ink md:text-xl"
        >
          {ar
            ? DRIVER_OFFLINE_STATUS_MODAL.title.ar
            : DRIVER_OFFLINE_STATUS_MODAL.title.en}
        </h2>
        <p className="mt-2 text-sm font-medium leading-relaxed text-ink-muted">
          {ar
            ? DRIVER_OFFLINE_STATUS_MODAL.body.ar
            : DRIVER_OFFLINE_STATUS_MODAL.body.en}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={onGoOnline}
            className="touch-manipulation w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white transition-all hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-60"
          >
            {loading
              ? ar
                ? "جاري التفعيل…"
                : "Going online…"
              : ar
                ? "التبديل إلى متصل"
                : "Go online"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl border border-line bg-white py-3 text-sm font-bold text-ink transition-colors hover:bg-surface-alt"
          >
            {ar ? "إلغاء" : "Cancel"}
          </button>
        </div>
      </div>
    </div>
  );
}
