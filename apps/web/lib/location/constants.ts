/** Server browse preview pin — not a saved guest/account delivery location. */
export const RIYADH_PREVIEW_COORDS = {
  lat: 24.7136,
  lng: 46.6753,
} as const;

/** Guest/one-off coordinates. Readable by the server. */
export const GUEST_LOCATION_COOKIE = "ajeeb_guest_loc";

/** Persisted active selector: saved address UUID or `current`. */
export const LOCATION_SELECTOR_COOKIE = "ajeeb_loc_selector";

/** URL/cookie value for a one-off pin (guest cookie), not a saved address. */
export const CURRENT_LOCATION_SELECTOR = "current";

const PREVIEW_EPS = 1e-4;

/** True when coordinates match the Riyadh browse-preview fallback exactly. */
export function isRiyadhPreviewCoordinate(lat: number, lng: number): boolean {
  return (
    Math.abs(lat - RIYADH_PREVIEW_COORDS.lat) < PREVIEW_EPS &&
    Math.abs(lng - RIYADH_PREVIEW_COORDS.lng) < PREVIEW_EPS
  );
}
