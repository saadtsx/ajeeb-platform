"use server";

import {
  looksLikeGoogleMapsUrl,
  normalizeGoogleMapsUrl,
  parseGoogleMapsCoords,
} from "@/lib/location/parse-google-maps-url";

export async function resolveGoogleMapsLocationAction(
  locale: string,
  input: string
): Promise<{ lat: number; lng: number } | { error: string }> {
  const ar = locale === "ar";
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      error: ar
        ? "أدخل عنوان المتجر أو رابط خرائط Google."
        : "Enter your store address or a Google Maps link.",
    };
  }

  const direct = parseGoogleMapsCoords(trimmed);
  if (direct) return direct;

  if (!looksLikeGoogleMapsUrl(trimmed)) {
    return {
      error: ar
        ? "لم يتم العثور على موقع. جرّب عنواناً أو رابط Google Maps."
        : "Could not find that location. Try an address or Google Maps link.",
    };
  }

  const url = normalizeGoogleMapsUrl(trimmed);

  try {
    const response = await fetch(url, {
      method: "GET",
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; AjeebLocationBot/1.0; +https://ajeeb.app)",
      },
      cache: "no-store",
    });

    const resolved = parseGoogleMapsCoords(response.url);
    if (resolved) return resolved;

    const body = await response.text();
    const fromBody = parseGoogleMapsCoords(body);
    if (fromBody) return fromBody;
  } catch {
    // fall through to error below
  }

  return {
    error: ar
      ? "تعذر قراءة رابط Google Maps. الصق الرابط الكامل أو ابحث بالعنوان."
      : "Could not read that Google Maps link. Paste the full link or search by address.",
  };
}
