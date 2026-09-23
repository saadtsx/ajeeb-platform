import assert from "node:assert/strict";
import { test } from "vitest";
import {
  attachNearbyDiscovery,
  parseGuestLocationCookie,
  previewDeliveryContext,
  resolveActiveDeliveryContext,
  resolveCheckoutAddressId,
  storeOrderingDisabled,
  withLocationSelector,
} from "./active-delivery";

const HOME_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const WORK_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2";
const FOREIGN_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1";

const home = {
  id: HOME_ID,
  label: "Home",
  address_line: "Al Olaya, Riyadh",
  city: "Riyadh",
  is_default: true,
  lat: 24.7136,
  lng: 46.6753,
};

const work = {
  id: WORK_ID,
  label: "Work",
  address_line: "King Fahd Rd, Riyadh",
  city: "Riyadh",
  is_default: false,
  lat: 24.76,
  lng: 46.72,
};

const olayaGuest = {
  lat: 24.715,
  lng: 46.678,
  label: "Al Olaya pin",
};

const farGuest = {
  lat: 26.3,
  lng: 50.2,
  label: "Outside all radii",
};

test("TEST 1: signed-in current selector uses guest coords, not default address", () => {
  const discovery = resolveActiveDeliveryContext({
    urlSelector: "current",
    cookieSelector: HOME_ID,
    addresses: [home, work],
    guest: olayaGuest,
  });
  const store = resolveActiveDeliveryContext({
    urlSelector: "current",
    cookieSelector: HOME_ID,
    addresses: [home, work],
    guest: olayaGuest,
  });

  assert.equal(discovery.source, "guest_cookie");
  assert.equal(discovery.selector, "current");
  assert.equal(discovery.addressId, null);
  assert.equal(discovery.lat, olayaGuest.lat);
  assert.equal(discovery.lng, olayaGuest.lng);
  assert.equal(discovery.isPreview, false);
  assert.equal(discovery.canCheckout, false);
  assert.deepEqual(
    { selector: store.selector, lat: store.lat, lng: store.lng },
    { selector: discovery.selector, lat: discovery.lat, lng: discovery.lng }
  );
  assert.equal(
    storeOrderingDisabled({ isPreview: store.isPreview, withinRadius: true }),
    false
  );
});

test("TEST 1 safety net: cookie current without URL still beats default", () => {
  const ctx = resolveActiveDeliveryContext({
    urlSelector: null,
    cookieSelector: "current",
    addresses: [home, work],
    guest: olayaGuest,
  });
  assert.equal(ctx.source, "guest_cookie");
  assert.equal(ctx.lat, olayaGuest.lat);
  assert.notEqual(ctx.addressId, HOME_ID);
});

test("TEST 2: guest outside all radii stays a real location, not preview", () => {
  const delivery = resolveActiveDeliveryContext({
    urlSelector: "current",
    cookieSelector: "current",
    addresses: [],
    guest: farGuest,
  });
  const attached = attachNearbyDiscovery(delivery, {
    merchants: [],
    error: null,
  });

  assert.equal(delivery.isPreview, false);
  assert.equal(attached.delivery.isPreview, false);
  assert.equal(attached.nearbyMerchants.length, 0);
  assert.equal(attached.discoveryError, null);
  assert.equal(
    storeOrderingDisabled({
      isPreview: attached.delivery.isPreview,
      withinRadius: false,
    }),
    true
  );
});

test("TEST 3: discovery RPC error does not become preview or merchants", () => {
  const delivery = resolveActiveDeliveryContext({
    urlSelector: "current",
    cookieSelector: "current",
    addresses: [],
    guest: olayaGuest,
  });
  const attached = attachNearbyDiscovery(delivery, {
    merchants: [{ id: "should-not-leak" }],
    error: "get_nearby_merchants failed",
  });

  assert.equal(attached.delivery.isPreview, false);
  assert.equal(attached.delivery.source, "guest_cookie");
  assert.equal(attached.nearbyMerchants.length, 0);
  assert.equal(attached.discoveryError, "get_nearby_merchants failed");
});

test("TEST 3: preview-mode RPC error still returns no merchants", () => {
  const attached = attachNearbyDiscovery(previewDeliveryContext(), {
    merchants: [{ id: "preview-merchant" }],
    error: "rpc down",
  });
  assert.equal(attached.delivery.isPreview, true);
  assert.equal(attached.nearbyMerchants.length, 0);
  assert.equal(attached.discoveryError, "rpc down");
});

test("TEST 4: saved address A stays A through discovery and merchant URL", () => {
  const discovery = resolveActiveDeliveryContext({
    urlSelector: WORK_ID,
    cookieSelector: HOME_ID,
    addresses: [home, work],
    guest: olayaGuest,
  });
  const store = resolveActiveDeliveryContext({
    urlSelector: WORK_ID,
    cookieSelector: HOME_ID,
    addresses: [home, work],
    guest: olayaGuest,
  });
  assert.equal(discovery.addressId, WORK_ID);
  assert.equal(store.addressId, WORK_ID);
  assert.equal(store.lat, work.lat);
  assert.equal(
    withLocationSelector("/en/stores/merchant-x", discovery.selector),
    `/en/stores/merchant-x?addressId=${WORK_ID}`
  );
});

test("TEST 5: newest selector wins; no silent default fallback", () => {
  const first = resolveActiveDeliveryContext({
    urlSelector: HOME_ID,
    cookieSelector: HOME_ID,
    addresses: [home, work],
    guest: olayaGuest,
  });
  const second = resolveActiveDeliveryContext({
    urlSelector: WORK_ID,
    cookieSelector: HOME_ID,
    addresses: [home, work],
    guest: olayaGuest,
  });
  const third = resolveActiveDeliveryContext({
    urlSelector: HOME_ID,
    cookieSelector: WORK_ID,
    addresses: [home, work],
    guest: olayaGuest,
  });
  assert.equal(first.addressId, HOME_ID);
  assert.equal(second.addressId, WORK_ID);
  assert.equal(third.addressId, HOME_ID);
});

test("TEST 6: one-off location never checks out against the default address", () => {
  const checkout = resolveCheckoutAddressId({
    urlSelector: "current",
    cookieSelector: HOME_ID,
    addresses: [home, work],
  });
  assert.equal(checkout.reason, "one_off");
  assert.equal(checkout.addressId, null);

  const cookieOnly = resolveCheckoutAddressId({
    urlSelector: null,
    cookieSelector: "current",
    addresses: [home, work],
  });
  assert.equal(cookieOnly.reason, "one_off");
  assert.equal(cookieOnly.addressId, null);
});

test("foreign or deleted URL address is not substituted at checkout", () => {
  const checkout = resolveCheckoutAddressId({
    urlSelector: FOREIGN_ID,
    cookieSelector: HOME_ID,
    addresses: [home, work],
  });
  assert.equal(checkout.reason, "not_owned");
  assert.equal(checkout.addressId, null);
});

test("implicit checkout without selector uses the default saved address", () => {
  const checkout = resolveCheckoutAddressId({
    urlSelector: null,
    cookieSelector: null,
    addresses: [home, work],
  });
  assert.equal(checkout.reason, "ok");
  assert.equal(checkout.addressId, HOME_ID);
});

test("genuine empty nearby result stays non-preview when a real location exists", () => {
  const delivery = resolveActiveDeliveryContext({
    urlSelector: HOME_ID,
    cookieSelector: HOME_ID,
    addresses: [home],
    guest: null,
  });
  const attached = attachNearbyDiscovery(delivery, { merchants: [], error: null });
  assert.equal(attached.delivery.isPreview, false);
  assert.equal(attached.delivery.addressId, HOME_ID);
  assert.equal(attached.nearbyMerchants.length, 0);
  assert.equal(attached.discoveryError, null);
});

test("preview is only used when no real location exists", () => {
  const ctx = resolveActiveDeliveryContext({
    urlSelector: null,
    cookieSelector: null,
    addresses: [],
    guest: null,
  });
  assert.equal(ctx.isPreview, true);
  assert.equal(ctx.source, "preview");
  assert.equal(ctx.canCheckout, false);
});

test("withLocationSelector propagates current", () => {
  assert.equal(
    withLocationSelector("/en/stores/abc", "current"),
    "/en/stores/abc?addressId=current"
  );
});

test("foreign cookie selector is not silently replaced by the default address", () => {
  const browse = resolveActiveDeliveryContext({
    urlSelector: null,
    cookieSelector: FOREIGN_ID,
    addresses: [home, work],
    guest: null,
  });
  assert.equal(browse.isPreview, true);
  assert.notEqual(browse.addressId, HOME_ID);

  const checkout = resolveCheckoutAddressId({
    urlSelector: null,
    cookieSelector: FOREIGN_ID,
    addresses: [home, work],
  });
  assert.equal(checkout.reason, "not_owned");
  assert.equal(checkout.addressId, null);
});

test("implicit discovery without selector still uses the default saved address", () => {
  const ctx = resolveActiveDeliveryContext({
    urlSelector: null,
    cookieSelector: null,
    addresses: [home, work],
    guest: null,
  });
  assert.equal(ctx.addressId, HOME_ID);
  assert.equal(ctx.source, "saved_address");
});

test("parseGuestLocationCookie rejects preview pin and invalid JSON", () => {
  assert.equal(parseGuestLocationCookie(undefined), null);
  assert.equal(parseGuestLocationCookie("not-json"), null);
  const preview = encodeURIComponent(
    JSON.stringify({ lat: 24.7136, lng: 46.6753, label: "Riyadh" })
  );
  assert.equal(parseGuestLocationCookie(preview), null);
  const ok = encodeURIComponent(
    JSON.stringify({ lat: 24.715, lng: 46.678, label: "Olaya" })
  );
  assert.deepEqual(parseGuestLocationCookie(ok), {
    lat: 24.715,
    lng: 46.678,
    label: "Olaya",
  });
});
