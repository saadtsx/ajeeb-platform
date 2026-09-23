/**
 * Google Maps API key — required only for interactive map, Places autocomplete,
 * and reverse geocoding. Browser geolocation does NOT need this key.
 */
export function getGoogleMapsApiKey(): string | null {
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
  return key ? key : null;
}

export function hasGoogleMapsApiKey(): boolean {
  return Boolean(getGoogleMapsApiKey());
}
