import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";
import { getPublicEnv } from "@/lib/env/public";
import { applyLongLivedSessionCookieOptions } from "@/lib/supabase/session-cookies";

export type MiddlewareVerifiedUser = {
  id: string;
  email: string;
  phone: string;
};

/**
 * Refresh the Supabase auth session and apply updated cookies onto `request`
 * so Server Components in the same navigation see the refreshed session.
 * Returns any Set-Cookie values that must be copied onto the final response,
 * plus the already-network-verified user (if any) from this same
 * `auth.getUser()` call — downstream code should reuse this instead of
 * calling `auth.getUser()` a second time, which would repeat the same
 * round trip to the Supabase auth server on every single navigation.
 */
export async function updateSession(request: NextRequest): Promise<{
  cookiesToApply: { name: string; value: string; options?: Record<string, unknown> }[];
  verifiedUser: MiddlewareVerifiedUser | null;
}> {
  const cookiesToApply: {
    name: string;
    value: string;
    options?: Record<string, unknown>;
  }[] = [];

  try {
    const env = getPublicEnv();
    const supabase = createServerClient<Database>(
      env.NEXT_PUBLIC_SUPABASE_URL,
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
            applyLongLivedSessionCookieOptions(cookiesToSet).forEach(
              ({ name, value, options }) => {
                // Mutate the request cookie jar so downstream RSC sees refreshed tokens
                // on this same navigation (critical on hard refresh when access token expired).
                request.cookies.set(name, value);
                cookiesToApply.push({ name, value, options });
              }
            );
          },
        },
      }
    );

    // Do not add logic between createServerClient and getUser — required by @supabase/ssr.
    const { data, error } = await supabase.auth.getUser();
    if (error) {
      console.error("[auth] middleware getUser:", error.message);
    }
    if (data.user) {
      return {
        cookiesToApply,
        verifiedUser: {
          id: data.user.id,
          email: data.user.email ?? "",
          phone: data.user.phone ?? "",
        },
      };
    }
  } catch (err) {
    console.error("[auth] middleware updateSession:", err);
  }

  return { cookiesToApply, verifiedUser: null };
}

export function applySessionCookies(
  response: NextResponse,
  cookiesToApply: { name: string; value: string; options?: Record<string, unknown> }[]
) {
  cookiesToApply.forEach(({ name, value, options }) => {
    response.cookies.set(name, value, options);
  });
  return response;
}
