"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useEffect, useRef, useState, useCallback } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { isRiyadhPreviewCoordinate } from "@/lib/location/constants";
import { setGuestLocation, getGuestLocation } from "@/lib/location/guest-location";
import { deliveryAreaFromAddress } from "@/lib/address-display";
import {
  getSelectedAddressId,
  persistDeliverySelector,
} from "@/lib/selected-address";
import { createAddressAction } from "@/server/actions/addresses";
import type { CustomerAddressRow } from "@/server/queries/addresses";
import { PinIcon, ChevronDownIcon, ChevronIcon } from "@/components/ajeeb/icons";
import { LocationMapSection } from "@/components/customer/location-map-section";
import { cn } from "@/lib/utils";

export function NavbarLocationDropdown({
  locale,
  addresses,
  isLoggedIn,
  variant = "navbar",
  nearbyCount,
  deliveryArea,
  isPreview = false,
  flush = false,
}: {
  locale: string;
  addresses: CustomerAddressRow[];
  isLoggedIn: boolean;
  variant?: "navbar" | "overlay" | "compact";
  nearbyCount?: number;
  deliveryArea?: string | null;
  isPreview?: boolean;
  flush?: boolean;
}) {
  const t = useTranslations("home");
  const tCommon = useTranslations("common");
  const ar = locale === "ar";
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const panelRef = useRef<HTMLDivElement>(null);
  const portalRef = useRef<HTMLDivElement>(null);

  const [open, setOpen] = useState(false);
  const [panelPos, setPanelPos] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [addressLine, setAddressLine] = useState("");
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);
  const [saveLocation, setSaveLocation] = useState(false);
  const [tagName, setTagName] = useState("");
  const [guestArea, setGuestArea] = useState("");

  const selectedId = searchParams.get("addressId");

  useEffect(() => {
    if (selectedId === "current") {
      const guest = getGuestLocation();
      setGuestArea(guest?.label ? deliveryAreaFromAddress(guest.label) : "");
    } else {
      setGuestArea("");
    }
  }, [selectedId]);

  useEffect(() => {
    const persistable =
      selectedId === "current" ||
      Boolean(selectedId && addresses.some((a) => a.id === selectedId));
    if (selectedId && persistable) {
      persistDeliverySelector(selectedId);
      return;
    }
    if (selectedId) return;
    const stored = getSelectedAddressId();
    if (
      stored === "current" ||
      (stored && addresses.some((a) => a.id === stored))
    ) {
      persistDeliverySelector(stored);
      const params = new URLSearchParams(searchParams.toString());
      params.set("addressId", stored);
      router.replace(`${pathname}?${params.toString()}`);
    }
  }, [addresses, pathname, router, searchParams, selectedId]);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      const target = e.target as Node;
      if (
        !panelRef.current?.contains(target) &&
        !portalRef.current?.contains(target)
      ) {
        setOpen(false);
        setShowNewForm(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpen(false);
        setShowNewForm(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Panel is portaled to <body> and fixed-positioned so it can't be clipped
  // by an ancestor's overflow-hidden (e.g. the mobile hero's rounded card).
  useEffect(() => {
    if (!open) return;
    function updatePosition() {
      const anchor = panelRef.current;
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      const width =
        variant === "overlay"
          ? rect.width
          : Math.min(window.innerWidth - 32, 340);
      const isRtl = document.documentElement.dir === "rtl";
      let left = isRtl ? rect.right - width : rect.left;
      left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
      setPanelPos({ top: rect.bottom + 8, left, width });
    }
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, variant]);

  const onCoordsChange = useCallback((coords: { lat: number; lng: number }) => {
    setLat(coords.lat);
    setLng(coords.lng);
    setError(null);
  }, []);

  function navigate(addressId: string) {
    setOpen(false);
    setShowNewForm(false);
    setError(null);
    const params = new URLSearchParams(searchParams.toString());
    params.set("addressId", addressId);
    persistDeliverySelector(addressId);
    router.push(`${pathname}?${params.toString()}`);
  }

  const activeSaved = addresses.find((a) => a.id === selectedId);
  const isOneOff = selectedId === "current";
  const defaultAddr = addresses.find((a) => a.is_default) ?? addresses[0];

  const tagLabel = isOneOff
    ? ar
      ? "موقع جديد"
      : "New location"
    : activeSaved?.label ?? defaultAddr?.label ?? (ar ? "اختر العنوان" : "Select address");

  const areaLabel = isOneOff
    ? guestArea
    : deliveryAreaFromAddress(
        activeSaved?.address_line ?? defaultAddr?.address_line ?? "",
        activeSaved?.city ?? defaultAddr?.city
      );

  const overlayArea =
    deliveryArea?.trim() ||
    areaLabel ||
    (isPreview ? null : null);

  const overlayDisplay =
    overlayArea && !isPreview
      ? overlayArea
      : tCommon("selectAddress");

  async function applyNewLocation(e: React.FormEvent) {
    e.preventDefault();
    if (lat == null || lng == null || !addressLine.trim()) {
      setError(
        ar
          ? "حدد الموقع على الخريطة وأدخل العنوان"
          : "Pick a location on the map and enter the address"
      );
      return;
    }
    if (isRiyadhPreviewCoordinate(lat, lng)) {
      setError(
        ar
          ? "حرّك الدبوس قليلاً من موقع المعاينة"
          : "Move the pin slightly away from the preview location"
      );
      return;
    }
    if (saveLocation && isLoggedIn && !tagName.trim()) {
      setError(ar ? "أدخل اسم الوسم (مثل: العمة)" : "Enter a tag name (e.g. Aunty)");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (saveLocation && isLoggedIn) {
        const result = await createAddressAction(locale, {
          label: tagName.trim(),
          addressLine: addressLine.trim(),
          city: "Riyadh",
          latitude: lat,
          longitude: lng,
          isDefault: false,
        });
        if (result.error) {
          setError(result.error);
          return;
        }
        if (result.id) navigate(result.id);
        return;
      }

      setGuestLocation({ lat, lng, label: addressLine.trim() });
      navigate("current");
    } finally {
      setLoading(false);
    }
  }

  function openNewLocationForm() {
    if (variant === "overlay" || variant === "compact") {
      setOpen(false);
      setShowNewForm(false);
      router.push(`/${locale}/select-location`);
      return;
    }
    setShowNewForm(true);
    setSaveLocation(false);
    setTagName("");
    setAddressLine("");
    setLat(null);
    setLng(null);
    setError(null);
  }

  function toggleOpen() {
    setOpen((v) => !v);
  }

  const trigger =
    variant === "compact" ? (
      <button
        type="button"
        onClick={toggleOpen}
        className="flex touch-manipulation flex-col items-start gap-0 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
        aria-expanded={open}
        aria-haspopup={addresses.length > 0 ? "listbox" : undefined}
        aria-label={`${t("deliverTo")} ${overlayDisplay}`}
      >
        <span className="text-[11px] font-semibold leading-tight text-white/70">
          {t("deliverTo")}
        </span>
        <span className="mt-0.5 flex items-center gap-1 text-[17.5px] font-semibold leading-tight text-white">
          <span className="max-w-[46vw] truncate">{overlayDisplay}</span>
          <ChevronDownIcon className="h-3.5 w-3.5 shrink-0 text-white/80" />
        </span>
      </button>
    ) : variant === "overlay" ? (
      <button
        type="button"
        onClick={toggleOpen}
        className={cn(
          "flex w-full min-h-[52px] touch-manipulation items-center gap-2.5 px-3 py-2.5 text-start transition-colors",
          flush
            ? "rounded-t-[26px] bg-transparent [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-lavender/40"
            : cn(
                "rounded-2xl border border-white/70 bg-white/95",
                "active:bg-white",
                "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-white",
                open && "ring-2 ring-white"
              ),
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ajeeb/35"
        )}
        aria-expanded={open}
        aria-haspopup={addresses.length > 0 ? "listbox" : undefined}
        aria-label={`${t("deliverTo")} ${overlayDisplay}`}
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ajeeb-lavender">
          <PinIcon className="h-[18px] w-[18px] text-ajeeb" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-semibold leading-tight text-ajeeb-muted">
            {t("deliverTo")}
          </span>
          <span className="mt-0.5 block truncate text-[13px] font-extrabold leading-tight text-ajeeb-text">
            {overlayDisplay}
          </span>
          {typeof nearbyCount === "number" && (
            <span className="mt-0.5 flex items-center gap-1.5 text-xs font-medium leading-tight text-ajeeb-muted">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-ajeeb-green"
                aria-hidden
              />
              {t("baqalasNearby", { count: nearbyCount })}
            </span>
          )}
        </span>
        <ChevronIcon className="h-4 w-4 shrink-0 text-ajeeb-muted rtl:rotate-180" />
      </button>
    ) : (
      <button
        type="button"
        onClick={toggleOpen}
        className={cn(
          "flex max-w-[min(100%,280px)] touch-manipulation items-center gap-1.5 rounded-full border border-ajeeb-border bg-white px-3 py-2 text-xs font-semibold text-ajeeb-text transition-colors md:max-w-[320px]",
          "[@media(hover:hover)_and_(pointer:fine)]:hover:border-ajeeb",
          open && "border-ajeeb ring-2 ring-ajeeb/15"
        )}
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        <PinIcon className="h-4 w-4 shrink-0 text-ajeeb" />
        <span className="truncate font-bold">{tagLabel}</span>
        {areaLabel && (
          <>
            <span className="text-ajeeb-muted" aria-hidden>
              ·
            </span>
            <span className="truncate font-extrabold text-ajeeb">{areaLabel}</span>
          </>
        )}
        <ChevronDownIcon className="h-3.5 w-3.5 shrink-0 text-ajeeb-muted" />
      </button>
    );

  const panel = open && panelPos && (
    <div
      ref={portalRef}
      style={{
        position: "fixed",
        top: panelPos.top,
        left: panelPos.left,
        width: panelPos.width,
      }}
      className="z-50 rounded-2xl border border-ajeeb-border bg-white shadow-[0_18px_44px_rgba(54,13,105,.18)]"
    >
      {!showNewForm ? (
            <>
              <div className="max-h-64 overflow-y-auto p-2">
                {addresses.map((addr) => {
                  const area = deliveryAreaFromAddress(addr.address_line, addr.city);
                  return (
                    <button
                      key={addr.id}
                      type="button"
                      role="option"
                      aria-selected={selectedId === addr.id}
                      onClick={() => navigate(addr.id)}
                      className={cn(
                        "flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-start transition-colors",
                        "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-lavender",
                        selectedId === addr.id && "bg-ajeeb-lavender"
                      )}
                    >
                      <span className="text-sm font-extrabold text-ajeeb-text">
                        {addr.label}
                      </span>
                      <span className="shrink-0 text-xs font-extrabold text-ajeeb">
                        {area}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="border-t border-ajeeb-border p-2">
                <button
                  type="button"
                  onClick={openNewLocationForm}
                  className="flex min-h-[44px] w-full rounded-xl px-3 py-2.5 text-start text-sm font-bold text-ajeeb transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-lavender"
                >
                  + {ar ? "موقع جديد" : "New location"}
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={applyNewLocation} className="space-y-3 p-3">
              <p className="text-sm font-extrabold text-ajeeb-text">
                {ar ? "موقع توصيل جديد" : "New delivery location"}
              </p>

              <LocationMapSection
                locale={locale}
                lat={lat}
                lng={lng}
                onCoordsChange={onCoordsChange}
              />

              <input
                type="text"
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                placeholder={
                  ar ? "الشارع، الحي، المدينة" : "Street, district, city"
                }
                className="w-full rounded-xl border border-ajeeb-border px-3 py-2.5 text-sm font-medium outline-none focus:border-ajeeb"
                required
              />

              {isLoggedIn && (
                <>
                  <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-ajeeb-text">
                    <input
                      type="checkbox"
                      checked={saveLocation}
                      onChange={(e) => setSaveLocation(e.target.checked)}
                      className="h-4 w-4 rounded border-ajeeb-border text-ajeeb"
                    />
                    {ar ? "هل تريد حفظ هذا الموقع؟" : "Do you want to save this location?"}
                  </label>

                  {saveLocation && (
                    <input
                      type="text"
                      value={tagName}
                      onChange={(e) => setTagName(e.target.value)}
                      placeholder={ar ? "اسم الوسم (مثل: العمة)" : "Tag name (e.g. Aunty)"}
                      className="w-full rounded-xl border border-ajeeb-border px-3 py-2.5 text-sm font-medium outline-none focus:border-ajeeb"
                      required
                    />
                  )}
                </>
              )}

              {error && (
                <p className="text-xs font-semibold text-red-600">{error}</p>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewForm(false)}
                  className="flex-1 rounded-xl border border-ajeeb-border py-2.5 text-sm font-bold text-ajeeb-text"
                >
                  {ar ? "رجوع" : "Back"}
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 rounded-xl bg-ajeeb py-2.5 text-sm font-bold text-white disabled:opacity-60"
                >
                  {loading
                    ? ar
                      ? "جاري…"
                      : "Applying…"
                    : ar
                      ? "تطبيق"
                      : "Apply"}
                </button>
              </div>
            </form>
          )}
    </div>
  );

  return (
    <div
      className={cn("relative shrink-0", variant === "overlay" && "z-20 w-full")}
      ref={panelRef}
    >
      {trigger}
      {typeof document !== "undefined" && panel
        ? createPortal(panel, document.body)
        : null}
    </div>
  );
}
