import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";
import { getPublicEnv } from "@/lib/env/public";
import { applyLongLivedSessionCookieOptions } from "@/lib/supabase/session-cookies";

export async function createClient() {
  const cookieStore = await cookies();
  const env = getPublicEnv();

  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          try {
            applyLongLivedSessionCookieOptions(cookiesToSet).forEach(
              ({ name, value, options }) =>
                cookieStore.set(name, value, options as never)
            );
          } catch {
            // setAll from Server Component — safe to ignore if middleware refreshes session
          }
        },
      },
    }
  );
}
