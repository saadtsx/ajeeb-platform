import { cookies } from "next/headers";
import {
  attachNearbyDiscovery,
  parseGuestLocationCookie,
  resolveActiveDeliveryContext,
  type ActiveDeliveryContext,
} from "@/lib/location/active-delivery";
import {
  GUEST_LOCATION_COOKIE,
  LOCATION_SELECTOR_COOKIE,
  RIYADH_PREVIEW_COORDS,
} from "@/lib/location/constants";
import { getCustomerAddresses } from "./addresses";
import type { NearbyMerchant } from "./merchants";

export type BrowseLocation = {
  lat: number;
  lng: number;
  label: string;
  /** Geographic area only (e.g. Al Olaya) — never a personal address tag. */
  areaLabel: string;
  /** Set only when the location comes from a saved account address. */
  addressId: string | null;
  /** Propagate as `?addressId=` — saved UUID or `current`. */
  selector: string | null;
};

export { RIYADH_PREVIEW_COORDS } from "@/lib/location/constants";

export type HomeBrowseContext = {
  location: BrowseLocation;
  isPreview: boolean;
  nearbyMerchants: NearbyMerchant[];
  discoveryError: string | null;
  selector: string | null;
  canCheckout: boolean;
};

function toBrowseLocation(ctx: ActiveDeliveryContext): BrowseLocation {
  return {
    lat: ctx.lat,
    lng: ctx.lng,
    label: ctx.label,
    areaLabel: ctx.areaLabel,
    addressId: ctx.addressId,
    selector: ctx.selector,
  };
}

export async function resolveActiveDeliveryFromRequest(
  urlSelector?: string | null
): Promise<ActiveDeliveryContext> {
  const cookieStore = await cookies();
  const guest = parseGuestLocationCookie(
    cookieStore.get(GUEST_LOCATION_COOKIE)?.value
  );
  const cookieSelector =
    cookieStore.get(LOCATION_SELECTOR_COOKIE)?.value ?? null;
  const addresses = await getCustomerAddresses();
  return resolveActiveDeliveryContext({
    urlSelector,
    cookieSelector,
    addresses,
    guest,
  });
}

/**
 * Location used for public browsing (nearby stores, radius checks).
 * Returns null only for intentional Riyadh preview (no real location).
 */
export async function resolveBrowseLocation(
  addressId?: string | null
): Promise<BrowseLocation | null> {
  const ctx = await resolveActiveDeliveryFromRequest(addressId);
  if (ctx.isPreview) return null;
  return toBrowseLocation(ctx);
}

async function resolveBrowseWithMerchants(
  delivery: ActiveDeliveryContext
): Promise<HomeBrowseContext> {
  const { queryNearbyMerchants } = await import("./merchants");
  const nearby = await queryNearbyMerchants(delivery.lat, delivery.lng);
  const attached = attachNearbyDiscovery(delivery, nearby);
  return {
    location: toBrowseLocation(attached.delivery),
    isPreview: attached.delivery.isPreview,
    nearbyMerchants: attached.nearbyMerchants,
    discoveryError: attached.discoveryError,
    selector: attached.delivery.selector,
    canCheckout: attached.delivery.canCheckout,
  };
}

/**
 * Homepage browse context: real location when set, otherwise Riyadh preview.
 * RPC failures stay errors. Empty nearby results stay empty — never preview.
 */
export async function resolveHomeBrowseContext(
  addressId?: string | null
): Promise<HomeBrowseContext> {
  const delivery = await resolveActiveDeliveryFromRequest(addressId);
  return resolveBrowseWithMerchants(delivery);
}

/**
 * Stores list browse context. Same authoritative delivery context as homepage.
 */
export async function resolveStoresBrowseContext(
  addressId?: string | null
): Promise<HomeBrowseContext> {
  const delivery = await resolveActiveDeliveryFromRequest(addressId);
  return resolveBrowseWithMerchants(delivery);
}
