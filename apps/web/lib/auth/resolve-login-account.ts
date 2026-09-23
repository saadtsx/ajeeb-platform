import { createAdminClient } from "@/lib/supabase/admin";
import { phoneAuthEmails } from "@/lib/auth/phone-auth";
import {
  resolveLoginEmail,
  resolveLoginEmails,
} from "@/lib/auth/resolve-login-email";
import { saudiPhoneSchema } from "@/lib/validations/auth";

export type LoginAccount = {
  authEmail: string;
  phone: string;
};

function normalizeStoredPhone(raw: string): string | null {
  const parsed = saudiPhoneSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** Resolve login identifier (email or mobile) to auth email + OTP phone. */
export async function resolveLoginAccount(
  identifier: string
): Promise<LoginAccount | null> {
  const trimmed = identifier.trim();
  if (!trimmed) return null;

  if (!trimmed.includes("@")) {
    const authEmail = await resolveLoginEmail(trimmed);
    const phone = normalizeStoredPhone(trimmed);
    if (!authEmail || !phone) return null;
    return { authEmail, phone };
  }

  const admin = createAdminClient();
  const { data: userRow } = await admin
    .from("users")
    .select("email, phone")
    .eq("email", trimmed)
    .limit(1)
    .maybeSingle();

  const profile = userRow as { email: string | null; phone: string | null } | null;
  if (profile?.email && profile.phone) {
    const phone = normalizeStoredPhone(profile.phone);
    if (phone) {
      return { authEmail: profile.email.trim(), phone };
    }
  }

  return null;
}

/** Ordered auth emails for password sign-in (same canonical email as OTP, plus fallbacks). */
export async function collectSignInEmails(identifier: string): Promise<string[]> {
  const trimmed = identifier.trim();
  if (!trimmed) return [];
  if (trimmed.includes("@")) return [trimmed];

  const phone = normalizeStoredPhone(trimmed);
  if (!phone) return [];

  const ordered = new Set<string>();
  const account = await resolveLoginAccount(trimmed);
  if (account?.authEmail) ordered.add(account.authEmail);

  for (const email of await resolveLoginEmails(trimmed)) {
    ordered.add(email);
  }

  for (const email of phoneAuthEmails(phone)) {
    ordered.add(email);
  }

  return [...ordered];
}
