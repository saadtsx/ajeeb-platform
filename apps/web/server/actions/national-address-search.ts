"use server";

import {
  fetchSplFreeTextAddress,
  fetchSplShortAddress,
  formatSplAddressLine,
  isValidSplShortAddress,
  normalizeSplShortAddress,
  parseSplCoordinates,
} from "@/lib/location/spl-national-address";

export type NationalAddressLookupResult = {
  shortCode: string;
  lat: number;
  lng: number;
  city: string;
  addressLine: string;
};

function splApiKey(): string | null {
  return (
    process.env.SAUDI_NATIONAL_ADDRESS_API_KEY?.trim() ||
    process.env.SPL_NATIONAL_ADDRESS_API_KEY?.trim() ||
    null
  );
}

async function geocodeWithGoogle(
  query: string
): Promise<{ lat: number; lng: number } | null> {
  const key =
    process.env.GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
  if (!key) return null;

  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("address", query);
  url.searchParams.set("region", "sa");
  url.searchParams.set("key", key);

  const response = await fetch(url.toString(), { cache: "no-store" });
  if (!response.ok) return null;

  const data = (await response.json()) as {
    results?: Array<{ geometry?: { location?: { lat: number; lng: number } } }>;
  };
  const location = data.results?.[0]?.geometry?.location;
  if (!location) return null;
  return { lat: location.lat, lng: location.lng };
}

export async function resolveNationalShortAddressAction(
  locale: string,
  rawShortCode: string
): Promise<NationalAddressLookupResult | { error: string }> {
  const ar = locale === "ar";
  const shortCode = normalizeSplShortAddress(rawShortCode);

  if (!isValidSplShortAddress(shortCode)) {
    return {
      error: ar
        ? "أدخل عنواناً قصيراً صالحاً (4 حروف + 4 أرقام، مثال: RRME3911)."
        : "Enter a valid short address (4 letters + 4 digits, e.g. RRME3911).",
    };
  }

  const apiKey = splApiKey();
  const language = ar ? "A" : "E";

  let record = apiKey
    ? await fetchSplShortAddress(shortCode, apiKey, language)
    : null;

  if (!record && apiKey) {
    record = await fetchSplFreeTextAddress(shortCode, apiKey, language);
  }

  let coords = record ? parseSplCoordinates(record) : null;
  let city = record?.City?.trim() ?? "";
  let addressLine = record ? formatSplAddressLine(record) : "";

  if (!coords) {
    const google = await geocodeWithGoogle(
      `${shortCode} National Address Saudi Arabia`
    );
    if (google) {
      coords = google;
      if (!city) city = "Riyadh";
      if (!addressLine) {
        addressLine = ar
          ? `العنوان الوطني ${shortCode}`
          : `National Address ${shortCode}`;
      }
    }
  }

  if (!coords) {
    if (!apiKey) {
      return {
        error: ar
          ? "خدمة العنوان الوطني غير مهيأة على الخادم. أضف SAUDI_NATIONAL_ADDRESS_API_KEY."
          : "National Address service is not configured. Add SAUDI_NATIONAL_ADDRESS_API_KEY on the server.",
      };
    }
    return {
      error: ar
        ? "لم يتم العثور على هذا العنوان القصير. تحقق من الرمز في وثيقة العنوان الوطني (سبل)."
        : "Short address not found. Check the code on your SPL National Address document.",
    };
  }

  if (!city) city = "Riyadh";
  if (!addressLine) {
    addressLine = ar
      ? `العنوان الوطني ${shortCode}`
      : `National Address ${shortCode}`;
  }

  return {
    shortCode,
    lat: coords.lat,
    lng: coords.lng,
    city,
    addressLine,
  };
}
