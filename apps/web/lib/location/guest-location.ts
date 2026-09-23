"use client";

import {
  CURRENT_LOCATION_SELECTOR,
  GUEST_LOCATION_COOKIE,
} from "@/lib/location/constants";
import { persistDeliverySelector } from "@/lib/selected-address";

export type GuestLocation = {
  lat: number;
  lng: number;
  label: string;
};

export { GUEST_LOCATION_COOKIE };
export const GUEST_LOCATION_UPDATED_EVENT = "ajeeb:guest-location-updated";

/**
 * Guest browsing location. Stored in a cookie (not just localStorage) so
 * server components can render nearby stores for users without an account.
 * Selecting a pin also persists selector `current` so discovery and store
 * detail share the same context.
 */
export function setGuestLocation(loc: GuestLocation) {
  const value = encodeURIComponent(JSON.stringify(loc));
  document.cookie = `${GUEST_LOCATION_COOKIE}=${value}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`;
  persistDeliverySelector(CURRENT_LOCATION_SELECTOR);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(GUEST_LOCATION_UPDATED_EVENT));
  }
}

export function getGuestLocation(): GuestLocation | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie
    .split("; ")
    .find((c) => c.startsWith(`${GUEST_LOCATION_COOKIE}=`));
  if (!match) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(match.split("=").slice(1).join("=")));
    if (typeof parsed?.lat !== "number" || typeof parsed?.lng !== "number") return null;
    return parsed as GuestLocation;
  } catch {
    return null;
  }
}

export function clearGuestLocation() {
  document.cookie = `${GUEST_LOCATION_COOKIE}=; path=/; max-age=0`;
}
