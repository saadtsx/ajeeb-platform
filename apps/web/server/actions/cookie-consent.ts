"use server";

import { cookies } from "next/headers";
import {
  COOKIE_CONSENT_COOKIE,
  COOKIE_CONSENT_MAX_AGE_SECONDS,
  type CookieConsentDecision,
} from "@/lib/cookie-consent";

export async function setCookieConsentAction(decision: CookieConsentDecision) {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_CONSENT_COOKIE, decision, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: COOKIE_CONSENT_MAX_AGE_SECONDS,
    path: "/",
  });
}
