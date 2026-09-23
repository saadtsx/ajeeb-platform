"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CloseIcon } from "@/components/ajeeb/icons";
import { LottiePlayer } from "@/components/shared/lottie-player";

export function LocationRequiredModal({
  locale,
  open,
  geoBlocked,
  onClose,
  onUseCurrentLocation,
  loading,
}: {
  locale: string;
  open: boolean;
  geoBlocked: boolean;
  onClose: () => void;
  onUseCurrentLocation: () => void;
  loading?: boolean;
}) {
  const ar = locale === "ar";
  const pathname = usePathname();
  const returnTo = encodeURIComponent(pathname || `/${locale}`);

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
        aria-labelledby="location-modal-title"
        className="relative z-10 w-full max-w-md animate-slide-up-sheet rounded-t-3xl border border-ajeeb-border/60 bg-white p-6 shadow-2xl sm:rounded-3xl sm:animate-none"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute end-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-ajeeb-muted transition-colors hover:bg-ajeeb-lavender hover:text-ajeeb-text"
          aria-label={ar ? "إغلاق" : "Close"}
        >
          <CloseIcon className="h-4 w-4" />
        </button>

        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-ajeeb-lavender">
          <LottiePlayer path="/lottie/location.json" className="h-10 w-10" />
        </div>

        <h2
          id="location-modal-title"
          className="text-lg font-extrabold text-ajeeb-text md:text-xl"
        >
          {ar ? "حدد موقع التوصيل" : "Set your delivery location"}
        </h2>
        <p className="mt-2 text-sm font-medium leading-relaxed text-ajeeb-muted">
          {ar
            ? "يستخدم عجيب موقعك لعرض البقالات التي توصل إليك."
            : "Ajeeb uses your location to show super markets that deliver to you."}
        </p>

        {geoBlocked && (
          <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
            {ar
              ? "تم حظر إذن الموقع. اختر موقعك على الخريطة."
              : "Location permission was blocked. Choose your location on map."}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            disabled={loading}
            onClick={onUseCurrentLocation}
            className="touch-manipulation w-full rounded-2xl bg-ajeeb py-3 text-sm font-bold text-white transition-all hover:bg-ajeeb-deep active:scale-[0.98] disabled:opacity-60"
          >
            {loading
              ? ar
                ? "جاري تحديد الموقع…"
                : "Getting location…"
              : ar
                ? "استخدم موقعي الحالي"
                : "Use current location"}
          </button>
          <Link
            href={`/${locale}/select-location?returnTo=${returnTo}`}
            onClick={onClose}
            className="block w-full rounded-2xl border border-ajeeb-border bg-white py-3 text-center text-sm font-bold text-ajeeb-text transition-colors hover:bg-ajeeb-lavender"
          >
            {ar ? "اختر على الخريطة" : "Choose on map"}
          </Link>
        </div>
      </div>
    </div>
  );
}
