import assert from "node:assert/strict";
import { test } from "vitest";
import {
  isLocationDependentCustomerPath,
  isPersistableSelector,
  isSpeculativeSelectorRequest,
  locationSelectorBootstrapScript,
  shouldBootstrapLocationSelector,
  shouldPersistUrlSelectorFromRequest,
} from "./selector-cookie";

test("isPersistableSelector accepts current and UUIDs only", () => {
  assert.equal(isPersistableSelector("current"), true);
  assert.equal(
    isPersistableSelector("e0000000-0000-4000-8000-000000000002"),
    true
  );
  assert.equal(isPersistableSelector(null), false);
  assert.equal(isPersistableSelector(""), false);
  assert.equal(isPersistableSelector("Home"), false);
  assert.equal(isPersistableSelector("not-a-uuid"), false);
});

test("location-dependent paths include discovery surfaces and exclude account/auth", () => {
  assert.equal(isLocationDependentCustomerPath("/en"), true);
  assert.equal(isLocationDependentCustomerPath("/en/"), true);
  assert.equal(isLocationDependentCustomerPath("/ar/stores"), true);
  assert.equal(
    isLocationDependentCustomerPath(
      "/en/stores/b0000000-0000-4000-8000-000000000001"
    ),
    true
  );
  assert.equal(isLocationDependentCustomerPath("/en/checkout"), true);
  assert.equal(isLocationDependentCustomerPath("/en/cart"), true);
  assert.equal(isLocationDependentCustomerPath("/en/profile"), true);
  assert.equal(isLocationDependentCustomerPath("/en/select-location"), false);
  assert.equal(isLocationDependentCustomerPath("/en/addresses"), false);
  assert.equal(isLocationDependentCustomerPath("/en/orders"), false);
  assert.equal(isLocationDependentCustomerPath("/en/auth/login"), false);
  assert.equal(isLocationDependentCustomerPath("/en/location-bootstrap"), false);
  assert.equal(isLocationDependentCustomerPath("/en/merchant"), false);
});

test("bootstrap only when URL and cookie selectors are both missing", () => {
  assert.equal(
    shouldBootstrapLocationSelector({
      pathname: "/en",
      urlSelector: null,
      cookieSelector: null,
      bootDone: false,
    }),
    true
  );
  assert.equal(
    shouldBootstrapLocationSelector({
      pathname: "/en",
      urlSelector: null,
      cookieSelector: "e0000000-0000-4000-8000-000000000002",
      bootDone: false,
    }),
    false
  );
  assert.equal(
    shouldBootstrapLocationSelector({
      pathname: "/en",
      urlSelector: "current",
      cookieSelector: null,
      bootDone: false,
    }),
    false
  );
  assert.equal(
    shouldBootstrapLocationSelector({
      pathname: "/en",
      urlSelector: null,
      cookieSelector: null,
      bootDone: true,
    }),
    false
  );
  assert.equal(
    shouldBootstrapLocationSelector({
      pathname: "/en/select-location",
      urlSelector: null,
      cookieSelector: null,
      bootDone: false,
    }),
    false
  );
});

test("bootstrap script copies persistable localStorage onto the selector cookie", () => {
  const script = locationSelectorBootstrapScript();
  assert.match(script, /ajeeb_selected_address_id/);
  assert.match(script, /ajeeb_loc_selector/);
  assert.match(script, /ajeeb_loc_boot/);
  assert.match(script, /location\.replace/);
});

const HOME_ID = "e0000000-0000-4000-8000-000000000001";
const MOM_ID = "e0000000-0000-4000-8000-000000000002";

function headers(map: Record<string, string>) {
  const lower = Object.fromEntries(
    Object.entries(map).map(([key, value]) => [key.toLowerCase(), value])
  );
  return {
    get(name: string) {
      return lower[name.toLowerCase()] ?? null;
    },
  };
}

test("TEST 1: RSC/prefetch request with default addressId must not persist", () => {
  assert.equal(
    shouldPersistUrlSelectorFromRequest({
      urlSelector: HOME_ID,
      headers: headers({ rsc: "1" }),
    }),
    false
  );
  assert.equal(
    shouldPersistUrlSelectorFromRequest({
      urlSelector: HOME_ID,
      headers: headers({ "next-router-prefetch": "1" }),
    }),
    false
  );
  assert.equal(
    shouldPersistUrlSelectorFromRequest({
      urlSelector: HOME_ID,
      headers: headers({
        rsc: "1",
        "next-router-prefetch": "1",
        "next-url": "/en",
      }),
    }),
    false
  );
  assert.equal(
    shouldPersistUrlSelectorFromRequest({
      urlSelector: HOME_ID,
      headers: headers({
        purpose: "prefetch",
        "x-middleware-prefetch": "1",
      }),
    }),
    false
  );
  assert.equal(
    shouldPersistUrlSelectorFromRequest({
      urlSelector: HOME_ID,
      headers: headers({ accept: "text/x-component" }),
    }),
    false
  );
  assert.equal(
    shouldPersistUrlSelectorFromRequest({
      urlSelector: HOME_ID,
      headers: headers({}),
      searchParams: new URLSearchParams("_rsc=flight"),
    }),
    false
  );
});

test("TEST 2: explicit document navigation still persists the URL selector", () => {
  assert.equal(
    shouldPersistUrlSelectorFromRequest({
      urlSelector: MOM_ID,
      headers: headers({
        accept: "text/html",
        "sec-fetch-dest": "document",
      }),
    }),
    true
  );
});

test("TEST 3: document navigation can persist current", () => {
  assert.equal(
    shouldPersistUrlSelectorFromRequest({
      urlSelector: "current",
      headers: headers({ accept: "text/html" }),
    }),
    true
  );
});

test("TEST 4: prefetch storm of unrelated selectors never persists", () => {
  const storm = [HOME_ID, MOM_ID, "current", HOME_ID];
  for (const urlSelector of storm) {
    assert.equal(
      shouldPersistUrlSelectorFromRequest({
        urlSelector,
        headers: headers({ rsc: "1" }),
      }),
      false
    );
    assert.equal(isSpeculativeSelectorRequest(headers({ rsc: "1" })), true);
    assert.equal(
      isSpeculativeSelectorRequest(headers({}), new URLSearchParams("_rsc=x")),
      true
    );
  }
});

test("document request without persistable selector does not persist", () => {
  assert.equal(
    shouldPersistUrlSelectorFromRequest({
      urlSelector: null,
      headers: headers({ accept: "text/html" }),
    }),
    false
  );
  assert.equal(
    shouldPersistUrlSelectorFromRequest({
      urlSelector: "not-a-uuid",
      headers: headers({ accept: "text/html" }),
    }),
    false
  );
});
