import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { defaultLocale, locales } from "@/lib/i18n/config";
import {
  applySessionCookies,
  updateSession,
} from "@/lib/supabase/middleware";
import { LOCATION_SELECTOR_COOKIE } from "@/lib/location/constants";
import {
  LOCATION_SELECTOR_BOOT_COOKIE,
  selectorCookieOptions,
  shouldBootstrapLocationSelector,
  shouldPersistUrlSelectorFromRequest,
} from "@/lib/location/selector-cookie";

const intlMiddleware = createMiddleware({
  locales,
  defaultLocale,
  localePrefix: "always",
});

function localeFromPath(pathname: string): string {
  const first = pathname.split("/").filter(Boolean)[0];
  return locales.includes(first as (typeof locales)[number])
    ? first
    : defaultLocale;
}

function copyCookies(from: NextResponse, to: NextResponse) {
  from.cookies.getAll().forEach((cookie) => {
    to.cookies.set(cookie.name, cookie.value, { path: "/" });
  });
}

/**
 * Refresh Supabase session cookies onto the request first so Server Components
 * see the logged-in user on hard refresh, then run next-intl, then apply the
 * location-selector cookie/bootstrap-redirect logic. Role checks live in
 * route layouts. Explicit logout is the only path to login.
 */
export async function middleware(request: NextRequest) {
  request.headers.set("x-pathname", request.nextUrl.pathname);

  // Must run before intl so refreshed sb-* cookies exist on `request` when
  // next-intl builds NextResponse.next({ request: { headers } }) for RSC.
  const { cookiesToApply, verifiedUser } = await updateSession(request);

  // Propagate the already-network-verified user via a request header so
  // getSessionUser() (called on every layout/page render) doesn't repeat
  // the same auth.getUser() round trip to Supabase's auth server on every
  // single navigation — that duplicate call was a real, measurable source
  // of per-click latency. Same technique already used for x-pathname above.
  request.headers.set("x-ajeeb-verified-uid", verifiedUser?.id ?? "");
  request.headers.set("x-ajeeb-verified-uemail", verifiedUser?.email ?? "");
  request.headers.set("x-ajeeb-verified-uphone", verifiedUser?.phone ?? "");

  const response = intlMiddleware(request);
  applySessionCookies(response, cookiesToApply);
  response.headers.set("x-pathname", request.nextUrl.pathname);

  const pathname = request.nextUrl.pathname;
  const urlSelector = request.nextUrl.searchParams.get("addressId");
  const cookieSelector =
    request.cookies.get(LOCATION_SELECTOR_COOKIE)?.value ?? null;
  const bootDone =
    request.cookies.get(LOCATION_SELECTOR_BOOT_COOKIE)?.value === "1";
  const cookieOpts = selectorCookieOptions();

  if (
    urlSelector &&
    shouldPersistUrlSelectorFromRequest({
      urlSelector,
      headers: request.headers,
      searchParams: request.nextUrl.searchParams,
    })
  ) {
    response.cookies.set(LOCATION_SELECTOR_COOKIE, urlSelector, cookieOpts);
  }

  if (
    !shouldBootstrapLocationSelector({
      pathname,
      urlSelector,
      cookieSelector,
      bootDone,
    })
  ) {
    return response;
  }

  const rewriteUrl = request.nextUrl.clone();
  rewriteUrl.pathname = `/${localeFromPath(pathname)}/location-bootstrap`;
  rewriteUrl.search = "";
  const rewritten = NextResponse.rewrite(rewriteUrl);
  copyCookies(response, rewritten);
  rewritten.headers.set("x-pathname", pathname);
  rewritten.headers.set("x-ajeeb-loc-boot", "1");
  return rewritten;
}

export const config = {
  matcher: ["/((?!_next|api|.*\\..*).*)"],
};
