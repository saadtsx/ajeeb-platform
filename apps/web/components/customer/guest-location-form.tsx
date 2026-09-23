"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { setGuestLocation } from "@/lib/location/guest-location";
import { isRiyadhPreviewCoordinate } from "@/lib/location/constants";
import { PinIcon } from "@/components/ajeeb/icons";
import { LocationMapSection } from "./location-map-section";

const inputCls =
  "w-full rounded-xl border border-ajeeb-border bg-white px-4 py-3 text-sm font-medium text-ajeeb-text outline-none transition-colors placeholder:text-ajeeb-muted focus:border-ajeeb";
const labelCls = "mb-1.5 mt-4 block text-xs font-bold text-ajeeb-text";

export function GuestLocationForm({
  locale,
  returnTo,
}: {
  locale: string;
  returnTo?: string;
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const [label, setLabel] = useState("");
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onCoordsChange = useCallback(
    (coords: { lat: number; lng: number }) => {
      setLat(coords.lat);
      setLng(coords.lng);
      setError(null);
    },
    []
  );

  function useCurrentLocation() {
    setError(null);
    if (!navigator.geolocation) {
      setError(ar ? "الموقع غير مدعوم في متصفحك" : "Geolocation not supported");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = pos.coords.latitude;
        const nextLng = pos.coords.longitude;
        if (isRiyadhPreviewCoordinate(nextLat, nextLng)) {
          setError(
            ar
              ? "هذا موقع المعاينة التجريبي فقط. حرّك الدبوس قليلاً أو أدخل إحداثياتك الفعلية."
              : "That is the browse-preview pin only. Move the pin slightly or enter your actual coordinates."
          );
          return;
        }
        setLat(nextLat);
        setLng(nextLng);
        if (!label) {
          setLabel(`${nextLat.toFixed(4)}, ${nextLng.toFixed(4)}`);
        }
      },
      () =>
        setError(
          ar
            ? "تعذر الحصول على موقعك. اختر موقعك على الخريطة أدناه."
            : "Could not get your location. Pick your location on the map below."
        )
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (lat == null || lng == null) {
      setError(
        ar
          ? "حدد موقعك باستخدام زر الموقع الحالي أو عبر الخريطة"
          : "Set your location using current location or the map"
      );
      return;
    }
    if (isRiyadhPreviewCoordinate(lat, lng)) {
      setError(
        ar
          ? "موقع المعاينة التجريبي لا يُستخدم للتوصيل. حدد موقعك الفعلي."
          : "The browse preview pin cannot be used for delivery. Set your actual location."
      );
      return;
    }
    setGuestLocation({ lat, lng, label: label.trim() });
    router.push(returnTo ?? `/${locale}/stores`);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={useCurrentLocation}
          className="inline-flex min-h-[44px] touch-manipulation items-center gap-2 rounded-full border border-ajeeb bg-white px-4 py-2 text-xs font-bold text-ajeeb transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-lavender"
        >
          <PinIcon className="h-4 w-4" />
          {ar ? "استخدم موقعي الحالي" : "Use current location"}
        </button>
      </div>

      <LocationMapSection
        locale={locale}
        lat={lat}
        lng={lng}
        onCoordsChange={onCoordsChange}
      />

      <label className={labelCls}>
        {ar ? "وصف الموقع (اختياري)" : "Location label (optional)"}
      </label>
      <input
        className={inputCls}
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        placeholder={ar ? "مثال: حي العليا" : "e.g. Al Olaya district"}
      />

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        className="mt-5 min-h-[48px] w-full touch-manipulation rounded-xl bg-ajeeb py-3 text-sm font-bold text-white transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-deep"
      >
        {ar ? "حفظ موقع التوصيل" : "Save delivery location"}
      </button>
    </form>
  );
}
