"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import {
  ADDRESS_LABEL_PRESETS,
  presetLabel,
  findPresetByLabel,
} from "@/lib/address-labels";
import { setSelectedAddressId } from "@/lib/selected-address";
import { createAddressAction } from "@/server/actions/addresses";
import { PinIcon } from "@/components/ajeeb/icons";
import { LocationMapSection } from "./location-map-section";

const inputCls =
  "w-full rounded-xl border border-ajeeb-border bg-white px-4 py-3 text-sm font-medium text-ajeeb-text outline-none transition-colors placeholder:text-ajeeb-muted focus:border-ajeeb";
const labelCls = "mb-1.5 mt-4 block text-xs font-bold text-ajeeb-text";

function withAddressId(path: string, addressId: string) {
  const [pathname, search = ""] = path.split("?");
  const params = new URLSearchParams(search);
  params.set("addressId", addressId);
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export function AddressForm({
  locale,
  onSuccess,
  redirectOnSuccess,
  returnTo,
}: {
  locale: string;
  onSuccess?: (id: string) => void;
  redirectOnSuccess?: boolean;
  returnTo?: string;
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const defaultPreset = ADDRESS_LABEL_PRESETS[0];
  const [label, setLabel] = useState(presetLabel(defaultPreset, locale));
  const [customLabel, setCustomLabel] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [city, setCity] = useState("Riyadh");
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);

  const otherPreset = ADDRESS_LABEL_PRESETS.find((p) => p.custom);
  const otherLabel = otherPreset ? presetLabel(otherPreset, locale) : "";
  const isOther = label === otherLabel;
  const finalLabel = isOther ? customLabel.trim() : label;

  const onCoordsChange = useCallback((coords: { lat: number; lng: number }) => {
    setLat(coords.lat);
    setLng(coords.lng);
    setError(null);
  }, []);

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setError(ar ? "الموقع غير مدعوم" : "Geolocation not supported");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude);
        setLng(pos.coords.longitude);
        if (!addressLine) {
          setAddressLine(
            `${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`
          );
        }
      },
      () => setError(ar ? "تعذر الحصول على الموقع" : "Could not get location")
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!finalLabel) {
      setError(ar ? "اختر أو اكتب اسم العنوان" : "Choose or enter an address tag");
      return;
    }
    if (!lat || !lng) {
      setError(
        ar
          ? "يرجى تحديد الموقع على الخريطة أو باستخدام موقعك الحالي"
          : "Set the location on the map or use your current location"
      );
      return;
    }
    setLoading(true);
    setError(null);
    setSaved(false);
    try {
      const result = await createAddressAction(locale, {
        label: finalLabel,
        addressLine,
        city,
        latitude: lat,
        longitude: lng,
        isDefault: false,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      if (!result.id) {
        setError(ar ? "تعذر حفظ العنوان" : "Could not save address");
        return;
      }
      setSaved(true);
      setSelectedAddressId(result.id);
      const href = returnTo
        ? withAddressId(returnTo, result.id)
        : redirectOnSuccess
          ? `/${locale}?addressId=${result.id}`
          : null;
      if (href) {
        // Next.js 15 refreshes the action's page after createAddressAction.
        // router.push is invoked but often never commits (no history.pushState).
        // A real document navigation cannot be cancelled by that refresh.
        window.location.assign(href);
        return;
      }
      if (onSuccess) onSuccess(result.id);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <p className="mt-4 text-xs font-medium text-ajeeb-muted">
        {ar
          ? "اختر وسم العنوان (المنزل، الأم، الأب، الأخ…)"
          : "Pick an address tag (Home, Mom, Dad, Brother…)"}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {ADDRESS_LABEL_PRESETS.map((p) => {
          const text = presetLabel(p, locale);
          const active =
            label === text ||
            (!isOther && findPresetByLabel(label, locale)?.key === p.key);
          return (
            <button
              key={p.key}
              type="button"
              onClick={() => setLabel(text)}
              className={`min-h-[40px] touch-manipulation rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                active
                  ? "bg-ajeeb text-white"
                  : "border border-ajeeb-border bg-white text-ajeeb-text [@media(hover:hover)_and_(pointer:fine)]:hover:border-ajeeb"
              }`}
            >
              {text}
            </button>
          );
        })}
      </div>

      {isOther && (
        <>
          <label className={labelCls}>{ar ? "اسم العنوان" : "Address tag"}</label>
          <input
            className={inputCls}
            value={customLabel}
            onChange={(e) => setCustomLabel(e.target.value)}
            placeholder={ar ? "مثال: بيت الجدة" : "e.g. Grandma's house"}
            required
          />
        </>
      )}

      <label className={labelCls}>{ar ? "العنوان" : "Street address"}</label>
      <input
        className={inputCls}
        value={addressLine}
        onChange={(e) => setAddressLine(e.target.value)}
        placeholder={ar ? "الشارع، الحي، المدينة" : "Street, district, city"}
        required
      />

      <label className={labelCls}>{ar ? "المدينة" : "City"}</label>
      <input className={inputCls} value={city} onChange={(e) => setCity(e.target.value)} />

      <LocationMapSection
        locale={locale}
        lat={lat}
        lng={lng}
        onCoordsChange={onCoordsChange}
      />

      <button
        type="button"
        onClick={useCurrentLocation}
        className="mt-4 inline-flex min-h-[44px] touch-manipulation items-center gap-2 rounded-full border border-ajeeb bg-white px-4 py-2 text-xs font-bold text-ajeeb transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-lavender"
      >
        <PinIcon className="h-4 w-4" />
        {ar ? "استخدم موقعي الحالي على الخريطة" : "Use my current location on map"}
      </button>

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700"
        >
          {error}
        </p>
      )}
      {saved && !error && (
        <p
          role="status"
          className="mt-3 rounded-lg bg-ajeeb-lavender px-3 py-2 text-xs font-semibold text-ajeeb"
        >
          {ar ? "تم حفظ العنوان" : "Address saved"}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        aria-busy={loading}
        className="mt-5 min-h-[48px] w-full touch-manipulation rounded-xl bg-ajeeb py-3 text-sm font-bold text-white transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-deep disabled:opacity-60"
      >
        {loading
          ? ar
            ? "جاري الحفظ…"
            : "Saving…"
          : ar
            ? "حفظ العنوان"
            : "Save address"}
      </button>
    </form>
  );
}
