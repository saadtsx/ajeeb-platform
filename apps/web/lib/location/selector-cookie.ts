import {
  CURRENT_LOCATION_SELECTOR,
  LOCATION_SELECTOR_COOKIE,
} from "./constants";
import { SELECTED_ADDRESS_KEY } from "../cart/types";

/** Session flag: client already tried to hydrate a missing selector cookie. */
export const LOCATION_SELECTOR_BOOT_COOKIE = "ajeeb_loc_boot";

export const SELECTOR_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

const UUID_SELECTOR_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isPersistableSelector(
  value: string | null | undefined
): value is string {
  if (!value) return false;
  if (value === CURRENT_LOCATION_SELECTOR) return true;
  return UUID_SELECTOR_RE.test(value);
}

export function selectorCookieOptions(): {
  path: string;
  maxAge: number;
  sameSite: "lax";
  secure: boolean;
  httpOnly: boolean;
} {
  return {
    path: "/",
    maxAge: SELECTOR_COOKIE_MAX_AGE_SECONDS,
    sameSite: "lax",
    secure: (process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("https://"),
    httpOnly: false,
  };
}

/**
 * Customer surfaces that SSR merchant/discovery links from ActiveDeliveryContext.
 * Auth, account, orders, and select-location are excluded.
 */
export function isLocationDependentCustomerPath(pathname: string): boolean {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length === 0) return false;
  const locale = parts[0];
  if (locale !== "ar" && locale !== "en") return false;
  const rest = parts.slice(1);
  if (rest[0] === "location-bootstrap") return false;
  if (rest.length === 0) return true;
  const [head] = rest;
  if (head === "stores") return true;
  if (head === "checkout" && rest.length === 1) return true;
  if (head === "cart" && rest.length === 1) return true;
  if (head === "profile" && rest.length === 1) return true;
  return false;
}

export type HeaderReader = {
  get(name: string): string | null | undefined;
};

/**
 * Next.js App Router prefetch / RSC flight / speculation.
 * Flight headers (`rsc`, `next-router-prefetch`) are often stripped before
 * user middleware; `_rsc` on the query string is the signal that remains.
 */
export function isSpeculativeSelectorRequest(
  headers: HeaderReader,
  searchParams?: { has(name: string): boolean } | null
): boolean {
  const rsc = headers.get("rsc");
  if (rsc === "1") return true;
  const routerPrefetch = headers.get("next-router-prefetch");
  if (routerPrefetch === "1" || routerPrefetch === "2") return true;
  if (headers.get("x-middleware-prefetch") === "1") return true;
  const purpose = `${headers.get("purpose") ?? ""} ${headers.get("sec-purpose") ?? ""}`.toLowerCase();
  if (purpose.includes("prefetch")) return true;
  const accept = (headers.get("accept") ?? "").toLowerCase();
  if (accept.includes("text/x-component")) return true;
  if (searchParams?.has("_rsc")) return true;
  return false;
}

/**
 * URL `addressId` may persist to `ajeeb_loc_selector` only on a real
 * document navigation (reload, location.replace, open-in-tab).
 * Prefetch and RSC flights are read-only for the global selector.
 */
export function shouldPersistUrlSelectorFromRequest(input: {
  urlSelector?: string | null;
  headers: HeaderReader;
  searchParams?: { has(name: string): boolean } | null;
}): boolean {
  if (!isPersistableSelector(input.urlSelector)) return false;
  if (isSpeculativeSelectorRequest(input.headers, input.searchParams)) return false;
  return true;
}

export function shouldBootstrapLocationSelector(input: {
  pathname: string;
  urlSelector?: string | null;
  cookieSelector?: string | null;
  bootDone?: boolean;
}): boolean {
  if (!isLocationDependentCustomerPath(input.pathname)) return false;
  if (input.bootDone) return false;
  if (isPersistableSelector(input.urlSelector)) return false;
  if (isPersistableSelector(input.cookieSelector)) return false;
  return true;
}

/**
 * Blocking inline script for the bootstrap document.
 * Copies a persistable localStorage selector onto the server-readable cookie,
 * then replaces so the next document request carries that cookie.
 */
export function locationSelectorBootstrapScript(): string {
  return `(function(){
  var KEY=${JSON.stringify(SELECTED_ADDRESS_KEY)};
  var COOKIE=${JSON.stringify(LOCATION_SELECTOR_COOKIE)};
  var BOOT=${JSON.stringify(LOCATION_SELECTOR_BOOT_COOKIE)};
  var CURRENT=${JSON.stringify(CURRENT_LOCATION_SELECTOR)};
  var YEAR=${String(SELECTOR_COOKIE_MAX_AGE_SECONDS)};
  var UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  function persistable(v){
    return v === CURRENT || (typeof v === "string" && UUID.test(v));
  }
  function setCookie(name, value, maxAge){
    document.cookie = name + "=" + encodeURIComponent(value) + "; path=/; max-age=" + maxAge + "; SameSite=Lax";
  }
  var stored = null;
  try { stored = localStorage.getItem(KEY); } catch (e) {}
  var url = new URL(location.href);
  if (persistable(stored)) {
    setCookie(COOKIE, stored, YEAR);
    url.searchParams.set("addressId", stored);
    location.replace(url.pathname + url.search + url.hash);
    return;
  }
  setCookie(BOOT, "1", 86400);
  location.replace(url.pathname + url.search + url.hash);
})();`;
}
