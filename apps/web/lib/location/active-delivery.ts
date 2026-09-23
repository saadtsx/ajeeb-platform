import { deliveryAreaFromAddress } from "../address-display";
import {
  CURRENT_LOCATION_SELECTOR,
  isRiyadhPreviewCoordinate,
  RIYADH_PREVIEW_COORDS,
} from "./constants";
import { isPersistableSelector } from "./selector-cookie";

export type DeliveryContextSource = "saved_address" | "guest_cookie" | "preview";

export type SavedAddressInput = {
  id: string;
  label: string;
  address_line: string;
  city: string | null;
  is_default: boolean;
  lat: number;
  lng: number;
};

export type GuestLocationInput = {
  lat: number;
  lng: number;
  label: string;
};

export type ActiveDeliveryContext = {
  source: DeliveryContextSource;
  /** Propagate as `?addressId=` — saved UUID or `current`. */
  selector: string | null;
  /** Saved address UUID only. Never `current`. */
  addressId: string | null;
  lat: number;
  lng: number;
  label: string;
  areaLabel: string;
  isPreview: boolean;
  /** True only for an owned saved address — the only checkout-capable context. */
  canCheckout: boolean;
};

export function isCurrentLocationSelector(
  value: string | null | undefined
): boolean {
  return value === CURRENT_LOCATION_SELECTOR;
}

export function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function parseGuestLocationCookie(
  raw: string | null | undefined
): GuestLocationInput | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(raw)) as {
      lat?: unknown;
      lng?: unknown;
      label?: unknown;
    };
    if (typeof parsed?.lat !== "number" || typeof parsed?.lng !== "number") {
      return null;
    }
    if (!isValidLatLng(parsed.lat, parsed.lng)) return null;
    if (isRiyadhPreviewCoordinate(parsed.lat, parsed.lng)) return null;
    const label =
      typeof parsed.label === "string" && parsed.label ? parsed.label : "";
    return { lat: parsed.lat, lng: parsed.lng, label };
  } catch {
    return null;
  }
}

export function withLocationSelector(
  path: string,
  selector: string | null | undefined
): string {
  const [pathname, search = ""] = path.split("?");
  const params = new URLSearchParams(search);
  if (selector) params.set("addressId", selector);
  else params.delete("addressId");
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

export function previewDeliveryContext(): ActiveDeliveryContext {
  return {
    source: "preview",
    selector: null,
    addressId: null,
    lat: RIYADH_PREVIEW_COORDS.lat,
    lng: RIYADH_PREVIEW_COORDS.lng,
    label: "",
    areaLabel: "",
    isPreview: true,
    canCheckout: false,
  };
}

function fromSaved(address: SavedAddressInput): ActiveDeliveryContext {
  return {
    source: "saved_address",
    selector: address.id,
    addressId: address.id,
    lat: address.lat,
    lng: address.lng,
    label: address.label
      ? `${address.label} · ${address.address_line}`
      : address.address_line,
    areaLabel: deliveryAreaFromAddress(address.address_line, address.city),
    isPreview: false,
    canCheckout: true,
  };
}

function fromGuest(guest: GuestLocationInput): ActiveDeliveryContext {
  const label = guest.label;
  return {
    source: "guest_cookie",
    selector: CURRENT_LOCATION_SELECTOR,
    addressId: null,
    lat: guest.lat,
    lng: guest.lng,
    label,
    areaLabel: label.includes(",") ? deliveryAreaFromAddress(label) : "",
    isPreview: false,
    canCheckout: false,
  };
}

function findOwned(
  addresses: SavedAddressInput[],
  id: string | null | undefined
): SavedAddressInput | null {
  if (!id || isCurrentLocationSelector(id)) return null;
  return addresses.find((row) => row.id === id) ?? null;
}

function defaultSaved(
  addresses: SavedAddressInput[]
): SavedAddressInput | null {
  return addresses.find((row) => row.is_default) ?? addresses[0] ?? null;
}

/**
 * Single authoritative active delivery context.
 *
 * URL selector wins when present.
 * Cookie selector is the persisted active context when the URL omits it.
 * `current` never falls through to a saved address.
 * Preview is only the no-real-location case — never an error/empty fallback.
 */
export function resolveActiveDeliveryContext(input: {
  urlSelector?: string | null;
  cookieSelector?: string | null;
  addresses: SavedAddressInput[];
  guest: GuestLocationInput | null;
}): ActiveDeliveryContext {
  const url = input.urlSelector || null;
  const cookie = input.cookieSelector || null;

  if (isCurrentLocationSelector(url)) {
    return input.guest ? fromGuest(input.guest) : previewDeliveryContext();
  }

  if (isPersistableSelector(url)) {
    const owned = findOwned(input.addresses, url);
    if (owned) return fromSaved(owned);
  }

  if (isCurrentLocationSelector(cookie)) {
    return input.guest ? fromGuest(input.guest) : previewDeliveryContext();
  }

  if (isPersistableSelector(cookie)) {
    const owned = findOwned(input.addresses, cookie);
    if (owned) return fromSaved(owned);
  }

  const explicitInvalid =
    (isPersistableSelector(url) && !isCurrentLocationSelector(url)) ||
    (isPersistableSelector(cookie) && !isCurrentLocationSelector(cookie));
  if (explicitInvalid) {
    if (input.guest) return fromGuest(input.guest);
    return previewDeliveryContext();
  }

  const fallback = defaultSaved(input.addresses);
  if (fallback) return fromSaved(fallback);
  if (input.guest) return fromGuest(input.guest);
  return previewDeliveryContext();
}

export type CheckoutAddressResolution = {
  addressId: string | null;
  reason: "ok" | "one_off" | "not_owned" | "missing";
};

/**
 * Checkout must never silently substitute a different saved address
 * for the selector the customer actually chose.
 */
export function resolveCheckoutAddressId(input: {
  urlSelector?: string | null;
  cookieSelector?: string | null;
  addresses: SavedAddressInput[];
}): CheckoutAddressResolution {
  const url = input.urlSelector || null;
  const cookie = input.cookieSelector || null;

  if (isCurrentLocationSelector(url)) {
    return { addressId: null, reason: "one_off" };
  }

  if (isPersistableSelector(url)) {
    const owned = findOwned(input.addresses, url);
    if (owned) return { addressId: owned.id, reason: "ok" };
    return { addressId: null, reason: "not_owned" };
  }

  if (isCurrentLocationSelector(cookie)) {
    return { addressId: null, reason: "one_off" };
  }

  if (isPersistableSelector(cookie)) {
    const owned = findOwned(input.addresses, cookie);
    if (owned) return { addressId: owned.id, reason: "ok" };
    return { addressId: null, reason: "not_owned" };
  }

  const fallback = defaultSaved(input.addresses);
  if (fallback) return { addressId: fallback.id, reason: "ok" };
  return { addressId: null, reason: "missing" };
}

export function attachNearbyDiscovery<T>(
  delivery: ActiveDeliveryContext,
  result: { merchants: T[]; error: string | null }
): {
  delivery: ActiveDeliveryContext;
  nearbyMerchants: T[];
  discoveryError: string | null;
} {
  if (result.error) {
    return {
      delivery,
      nearbyMerchants: [],
      discoveryError: result.error,
    };
  }
  return {
    delivery,
    nearbyMerchants: result.merchants,
    discoveryError: null,
  };
}

export function storeOrderingDisabled(input: {
  isPreview: boolean;
  withinRadius: boolean | null;
}): boolean {
  if (input.isPreview) return false;
  return input.withinRadius === false;
}
