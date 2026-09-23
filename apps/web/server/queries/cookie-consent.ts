import { cookies } from "next/headers";
import {
  COOKIE_CONSENT_COOKIE,
  type CookieConsentDecision,
} from "@/lib/cookie-consent";

export async function getCookieConsentDecision(): Promise<CookieConsentDecision | null> {
  const cookieStore = await cookies();
  const value = cookieStore.get(COOKIE_CONSENT_COOKIE)?.value;
  return value === "all" || value === "necessary" ? value : null;
}
