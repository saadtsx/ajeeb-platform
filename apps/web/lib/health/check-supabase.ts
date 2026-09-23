import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { getPublicEnv } from "@/lib/env/public";

const HEALTH_CHECK_TIMEOUT_MS = 5_000;

type CheckResult = "ok" | "unavailable";

/**
 * Verifies Supabase reachability with a read-only anon query against public RLS data.
 * Never uses the service-role key or mutates database state.
 */
export async function checkSupabaseConnectivity(): Promise<CheckResult> {
  try {
    const env = getPublicEnv();
    const supabase = createClient<Database>(
      env.NEXT_PUBLIC_SUPABASE_URL,
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      { auth: { persistSession: false, autoRefreshToken: false } }
    );

    const query = supabase
      .from("categories")
      .select("id", { head: true, count: "exact" })
      .eq("is_active", true)
      .limit(1);

    const timeout = new Promise<{ error: Error }>((resolve) => {
      setTimeout(() => resolve({ error: new Error("timeout") }), HEALTH_CHECK_TIMEOUT_MS);
    });

    const { error } = await Promise.race([query, timeout]);
    return error ? "unavailable" : "ok";
  } catch {
    return "unavailable";
  }
}
