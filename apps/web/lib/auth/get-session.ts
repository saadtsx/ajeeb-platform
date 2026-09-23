import { cache } from "react";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { isAuthConnectivityError } from "./connectivity";
import type { UserRole } from "./roles";

export type SessionUser = {
  id: string;
  email?: string;
  phone?: string;
  role: UserRole;
  fullName?: string;
  locale: string;
};

/**
 * Request-scoped dedupe — safe to call from nested layouts and pages.
 *
 * Identity is trusted from `x-ajeeb-verified-*` request headers, set once by
 * middleware.ts after its own `supabase.auth.getUser()` call (which does a
 * real network round trip to the Supabase auth server to validate the JWT).
 * Calling `auth.getUser()` again here would repeat that same round trip on
 * every layout/page render — i.e. on every single navigation — which was a
 * real, measurable source of per-click latency across the whole app. The
 * header is only ever set by our own middleware within the same request, so
 * this stays server-verified, not client-controlled.
 */
export const getSessionUser = cache(async function getSessionUser(): Promise<SessionUser | null> {
  const h = await headers();
  const uid = h.get("x-ajeeb-verified-uid");
  if (!uid) return null;

  const authEmail = h.get("x-ajeeb-verified-uemail") || undefined;
  const authPhone = h.get("x-ajeeb-verified-uphone") || undefined;

  const supabase = await createClient();
  let profile;
  try {
    const result = await supabase
      .from("users")
      .select("role, full_name, locale, phone, email")
      .eq("id", uid)
      .maybeSingle();
    if (result.error && isAuthConnectivityError(result.error)) {
      console.error("[auth] getSessionUser connectivity error:", result.error);
      return null;
    }
    if (result.error || !result.data) return null;
    profile = result.data;
  } catch (err) {
    console.error("[auth] getSessionUser:", err);
    return null;
  }

  const row = profile as {
    role: SessionUser["role"];
    full_name: string | null;
    locale: string | null;
    phone: string | null;
    email: string | null;
  };

  return {
    id: uid,
    email: row.email ?? authEmail,
    phone: row.phone ?? authPhone,
    role: row.role,
    fullName: row.full_name ?? undefined,
    locale: row.locale ?? "ar",
  };
});
