"use client";

import { isRiyadhPreviewCoordinate } from "./constants";
import { getGuestLocation } from "./guest-location";

/**
 * True when the user has a real delivery location — not server Riyadh preview fallback.
 * Account addresses count as real (server resolves default when browsing).
 * Guest cookie at exact preview coordinates is NOT treated as real.
 */
export function hasRealDeliveryLocation(hasAccountAddresses: boolean): boolean {
  if (hasAccountAddresses) return true;
  const guest = getGuestLocation();
  if (!guest) return false;
  if (isRiyadhPreviewCoordinate(guest.lat, guest.lng)) return false;
  return true;
}
