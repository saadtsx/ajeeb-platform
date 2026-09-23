import type { SupabaseClient } from "@supabase/supabase-js";
import { getMerchantLoginBlock } from "./merchant-login-gate";

export async function blockMerchantLoginIfNeeded(
  locale: string,
  supabase: SupabaseClient,
  userId: string,
  role: string
): Promise<{ error?: string }> {
  if (role !== "merchant" || !userId) {
    return {};
  }

  const block = await getMerchantLoginBlock(supabase, userId, locale);
  if (block.blocked) {
    await supabase.auth.signOut();
    return { error: block.message };
  }

  return {};
}
