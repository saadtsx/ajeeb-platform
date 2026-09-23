import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** Create a Supabase session after OTP verification (passwordless). */
export async function establishSessionForEmail(
  authEmail: string
): Promise<{ error?: string }> {
  const admin = createAdminClient();
  const supabase = await createClient();

  const { data, error } = await admin.auth.admin.generateLink({
    type: "magiclink",
    email: authEmail,
  });

  const tokenHash = data?.properties?.hashed_token;
  if (error || !tokenHash) {
    return {
      error:
        error?.message ??
        "Could not start session. Please try again or contact support.",
    };
  }

  const { error: emailTypeError } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: "email",
  });

  if (!emailTypeError) {
    return {};
  }

  const { error: magicLinkError } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type: "magiclink",
  });

  if (magicLinkError) {
    return { error: magicLinkError.message };
  }

  return {};
}
