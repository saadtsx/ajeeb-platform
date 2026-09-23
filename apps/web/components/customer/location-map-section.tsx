"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { RIYADH_PREVIEW_COORDS } from "@/lib/location/constants";
import { hasGoogleMapsApiKey, getGoogleMapsApiKey } from "@/lib/location/google-maps-config";
import {
  looksLikeGoogleMapsUrl,
  parseGoogleMapsCoords,
} from "@/lib/location/parse-google-maps-url";
import { resolveGoogleMapsLocationAction } from "@/server/actions/location-search";
import { PinIcon } from "@/components/ajeeb/icons";

type Coords = { lat: number; lng: number };

type LocationSearchContext = "store" | "delivery";

function searchCopy(locale: string, context: LocationSearchContext) {
  const ar = locale === "ar";
  if (context === "store") {
    return {
      label: ar ? "ابحث عن موقع المتجر" : "Find your store on the map",
      hint: ar
        ? "اكتب عنوان متجرك أو الصق رابط Google Maps (بما في ذلك الروابط المختصرة) للعثور على الموقع بدقة."
        : "Type your store address or paste a Google Maps link (including short links) to find your location easily and accurately.",
      placeholder: ar
        ? "مثال: شارع العليا، الرياض أو maps.app.goo.gl/..."
        : "e.g. Olaya St, Riyadh or maps.app.goo.gl/...",
      button: ar ? "بحث" : "Search",
      searching: ar ? "جاري البحث…" : "Searching…",
      notFound: ar
        ? "لم يتم العثور على الموقع. جرّب عنواناً أو رابط Google Maps."
        : "Location not found. Try an address or Google Maps link.",
    };
  }

  return {
    label: ar ? "ابحث عن موقع التوصيل" : "Find delivery location",
    hint: ar
      ? "اكتب العنوان أو الصق رابط Google Maps (بما في ذلك الروابط المختصرة)."
      : "Type an address or paste a Google Maps link (including short links).",
    placeholder: ar
      ? "العنوان أو رابط Google Maps"
      : "Address or Google Maps link",
    button: ar ? "بحث" : "Search",
    searching: ar ? "جاري البحث…" : "Searching…",
    notFound: ar
      ? "لم يتم العثور على الموقع."
      : "Location not found.",
  };
}

export function LocationMapSection({
  locale,
  lat,
  lng,
  onCoordsChange,
  searchContext = "delivery",
  enableLocationSearch = true,
  readOnly = false,
}: {
  locale: string;
  lat: number | null;
  lng: number | null;
  onCoordsChange: (coords: Coords) => void;
  searchContext?: LocationSearchContext;
  enableLocationSearch?: boolean;
  /** When true, map/marker are display-only (no drag or click). */
  readOnly?: boolean;
}) {
  const ar = locale === "ar";
  const copy = searchCopy(locale, searchContext);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<google.maps.Map | null>(null);
  const markerRef = useRef<google.maps.Marker | null>(null);
  const onCoordsChangeRef = useRef(onCoordsChange);
  const [mapError, setMapError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchError, setSearchError] = useState<string | null>(null);
  const [isSearching, startSearch] = useTransition();

  onCoordsChangeRef.current = onCoordsChange;

  const mapsEnabled = hasGoogleMapsApiKey();

  function applyCoords(coords: Coords) {
    onCoordsChangeRef.current(coords);
    setSearchError(null);
  }

  function geocodeAddress(query: string): Promise<Coords | null> {
    return new Promise((resolve) => {
      if (!window.google?.maps) {
        resolve(null);
        return;
      }

      const geocoder = new google.maps.Geocoder();
      geocoder.geocode({ address: query, region: "sa" }, (results, status) => {
        if (status === "OK" && results?.[0]) {
          const location = results[0].geometry.location;
          resolve({ lat: location.lat(), lng: location.lng() });
          return;
        }
        resolve(null);
      });
    });
  }

  function handleLocationSearch() {
    const query = searchQuery.trim();
    if (!query) return;

    setSearchError(null);

    startSearch(async () => {
      const direct = parseGoogleMapsCoords(query);
      if (direct) {
        applyCoords(direct);
        return;
      }

      if (looksLikeGoogleMapsUrl(query)) {
        const result = await resolveGoogleMapsLocationAction(locale, query);
        if ("error" in result) {
          setSearchError(result.error);
          return;
        }
        applyCoords(result);
        return;
      }

      const geocoded = await geocodeAddress(query);
      if (geocoded) {
        applyCoords(geocoded);
        return;
      }

      setSearchError(copy.notFound);
    });
  }

  useEffect(() => {
    if (!mapsEnabled || !mapContainerRef.current) return;

    let cancelled = false;
    const key = getGoogleMapsApiKey();
    if (!key) return;

    async function initMap() {
      try {
        await loadGoogleMapsScript(key!);
        if (cancelled || !mapContainerRef.current) return;

        const center = {
          lat: lat ?? RIYADH_PREVIEW_COORDS.lat,
          lng: lng ?? RIYADH_PREVIEW_COORDS.lng,
        };

        const map = new google.maps.Map(mapContainerRef.current, {
          center,
          zoom: 14,
          disableDefaultUI: false,
          gestureHandling: "greedy",
        });
        mapInstanceRef.current = map;

        const marker = new google.maps.Marker({
          map,
          position: center,
          draggable: !readOnly,
        });
        markerRef.current = marker;

        const sync = (position: google.maps.LatLng) => {
          onCoordsChangeRef.current({
            lat: position.lat(),
            lng: position.lng(),
          });
        };

        if (!readOnly) {
          marker.addListener("dragend", () => {
            const pos = marker.getPosition();
            if (pos) sync(pos);
          });

          map.addListener("click", (e: google.maps.MapMouseEvent) => {
            if (!e.latLng) return;
            marker.setPosition(e.latLng);
            sync(e.latLng);
          });
        }

        if (lat != null && lng != null) {
          const pos = new google.maps.LatLng(lat, lng);
          marker.setPosition(pos);
          map.panTo(pos);
        }
      } catch {
        if (!cancelled) {
          setMapError(
            ar
              ? "تعذر تحميل الخريطة. استخدم الموقع الحالي أو أدخل الإحداثيات يدوياً."
              : "Could not load the map. Use current location or enter coordinates manually."
          );
        }
      }
    }

    initMap();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- init when API key / readOnly mode is ready
  }, [mapsEnabled, ar, readOnly]);

  useEffect(() => {
    if (!mapsEnabled || !markerRef.current || !mapInstanceRef.current) return;
    if (lat == null || lng == null) return;
    const pos = new google.maps.LatLng(lat, lng);
    markerRef.current.setPosition(pos);
    mapInstanceRef.current.panTo(pos);
  }, [lat, lng, mapsEnabled]);

  if (!mapsEnabled) {
    return (
      <div className="mt-4 rounded-2xl border border-dashed border-ajeeb/40 bg-ajeeb-lavender/50 px-4 py-5 text-center">
        <p className="text-sm font-bold text-ajeeb-text">
          {ar ? "الخريطة التفاعلية غير متاحة" : "Interactive map unavailable"}
        </p>
        <p className="mt-2 text-xs font-medium leading-relaxed text-ajeeb-muted">
          {ar
            ? "أضف NEXT_PUBLIC_GOOGLE_MAPS_API_KEY لتفعيل الخريطة والبحث بالعنوان. يمكنك استخدام موقع المتصفح الحالي أو إدخال الإحداثيات يدوياً أدناه."
            : "Add NEXT_PUBLIC_GOOGLE_MAPS_API_KEY to enable the map and address search. You can still use browser location or enter coordinates manually below."}
        </p>
      </div>
    );
  }

  if (mapError) {
    return (
      <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-4 text-center">
        <p className="text-xs font-semibold text-red-700">{mapError}</p>
      </div>
    );
  }

  return (
    <div className="mt-4 space-y-3">
      {enableLocationSearch && (
        <div className="space-y-2">
          <label className="block text-xs font-bold text-ink">{copy.label}</label>
          <p className="text-xs font-medium leading-relaxed text-ajeeb-muted">
            {copy.hint}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleLocationSearch();
                }
              }}
              placeholder={copy.placeholder}
              className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-ajeeb-border bg-white px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={handleLocationSearch}
              disabled={isSearching || !searchQuery.trim()}
              className="min-h-[44px] touch-manipulation rounded-xl bg-ajeeb px-4 py-2 text-sm font-bold text-white [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-deep disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSearching ? copy.searching : copy.button}
            </button>
          </div>
          {searchError && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {searchError}
            </p>
          )}
        </div>
      )}

      <p className="flex items-start gap-1.5 text-xs font-semibold leading-relaxed text-ajeeb-muted">
        <PinIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ajeeb" />
        <span>
          {readOnly
            ? ar
              ? "يتم تحديد الموقع تلقائياً من العنوان القصير (العنوان الوطني)"
              : "Location is set automatically from your National Address short code"
            : searchContext === "store"
              ? ar
                ? "انقر على الخريطة أو اسحب الدبوس لضبط موقع المتجر بدقة"
                : "Tap the map or drag the pin to fine-tune your store location"
              : ar
                ? "انقر على الخريطة أو اسحب الدبوس لتحديد موقع التوصيل"
                : "Tap the map or drag the pin to set your delivery point"}
        </span>
      </p>
      <div
        ref={mapContainerRef}
        className="h-56 w-full min-h-[220px] overflow-hidden rounded-2xl border border-ajeeb-border bg-ajeeb-lavender/40 sm:h-64"
      />
      {lat != null && lng != null ? (
        <p className="flex items-center gap-1.5 text-xs font-semibold text-ajeeb">
          <PinIcon className="h-3.5 w-3.5 shrink-0" />
          {ar ? "تم تحديد الدبوس على الخريطة" : "Pin set on the map"}
        </p>
      ) : null}
    </div>
  );
}

function loadGoogleMapsScript(apiKey: string): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("SSR"));
  if (window.google?.maps) return Promise.resolve();

  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-ajeeb-google-maps="1"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("load failed")));
      if (window.google?.maps) resolve();
      return;
    }

    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}`;
    script.async = true;
    script.defer = true;
    script.dataset.ajeebGoogleMaps = "1";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("load failed"));
    document.head.appendChild(script);
  });
}
