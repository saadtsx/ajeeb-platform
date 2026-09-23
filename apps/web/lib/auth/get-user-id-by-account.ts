import { createAdminClient } from "@/lib/supabase/admin";
import { phoneLookupVariants } from "@/lib/auth/phone-auth";

/** Resolve auth user id from login account phone/email via public.users. */
export async function getUserIdByAccount(account: {
  authEmail: string;
  phone: string;
}): Promise<string | null> {
  const admin = createAdminClient();
  const variants = phoneLookupVariants(account.phone);

  const { data: byPhone } = await admin
    .from("users")
    .select("id")
    .in("phone", variants)
    .limit(1)
    .maybeSingle();

  const phoneRow = byPhone as { id: string } | null;
  if (phoneRow?.id) return phoneRow.id;

  const { data: byEmail } = await admin
    .from("users")
    .select("id")
    .eq("email", account.authEmail)
    .limit(1)
    .maybeSingle();

  const emailRow = byEmail as { id: string } | null;
  return emailRow?.id ?? null;
}
