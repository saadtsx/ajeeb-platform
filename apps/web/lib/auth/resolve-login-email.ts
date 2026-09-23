import { createAdminClient } from "@/lib/supabase/admin";
import { phoneAuthEmails, phoneLookupVariants } from "@/lib/auth/phone-auth";
import type { UserRole } from "@/lib/auth/roles";
import { saudiPhoneSchema } from "@/lib/validations/auth";

const LOGIN_ROLE_PRIORITY: Record<UserRole, number> = {
  merchant: 0,
  driver: 1,
  admin: 2,
  customer: 3,
};

/** auth.users email — must win over stale public.users.email for password login. */
const CANONICAL_AUTH_PRIORITY = -1;

function pickEmail(row: { email?: string | null } | null | undefined) {
  const email = row?.email?.trim();
  return email || null;
}

function isUsableUserId(userId: string | null | undefined): userId is string {
  return Boolean(userId?.trim());
}

async function authEmailForUserId(
  userId: string | null | undefined
): Promise<string | null> {
  if (!isUsableUserId(userId)) return null;
  try {
    const admin = createAdminClient();
    const { data, error } = await admin.auth.admin.getUserById(userId);
    if (error) return null;
    return pickEmail({ email: data.user?.email ?? null });
  } catch (err) {
    console.warn("[auth] authEmailForUserId:", err);
    return null;
  }
}

type LoginEmailCandidate = {
  email: string;
  priority: number;
};

function addCandidate(
  candidates: Map<string, LoginEmailCandidate>,
  email: string | null | undefined,
  priority: number
) {
  const trimmed = email?.trim();
  if (!trimmed) return;
  const existing = candidates.get(trimmed);
  if (!existing || priority < existing.priority) {
    candidates.set(trimmed, { email: trimmed, priority });
  }
}

function rolePriority(role: UserRole | null | undefined): number {
  if (!role) return LOGIN_ROLE_PRIORITY.customer;
  return LOGIN_ROLE_PRIORITY[role] ?? LOGIN_ROLE_PRIORITY.customer;
}

function sortLoginEmails(candidates: Map<string, LoginEmailCandidate>): string[] {
  return [...candidates.values()]
    .sort((a, b) => a.priority - b.priority || a.email.localeCompare(b.email))
    .map((candidate) => candidate.email);
}

async function collectLoginEmailsByPhone(
  normalizedPhone: string
): Promise<string[]> {
  const candidates = new Map<string, LoginEmailCandidate>();
  const variants = phoneLookupVariants(normalizedPhone);
  const syntheticPriority = LOGIN_ROLE_PRIORITY.customer + 2;

  let admin;
  try {
    admin = createAdminClient();
  } catch (err) {
    console.error("[auth] collectLoginEmailsByPhone admin client:", err);
    return phoneAuthEmails(normalizedPhone);
  }

  try {
    const { data: rpc, error: rpcError } = await (
      admin as unknown as {
        rpc(
          fn: "resolve_login_email_by_phone",
          args: { p_phone: string }
        ): Promise<{
          data: string | null;
          error: { code?: string; message: string } | null;
        }>;
      }
    ).rpc("resolve_login_email_by_phone", { p_phone: normalizedPhone });
    if (!rpcError && typeof rpc === "string") {
      addCandidate(candidates, rpc, CANONICAL_AUTH_PRIORITY);
    } else if (rpcError && rpcError.code !== "PGRST202") {
      console.warn("[auth] resolve_login_email_by_phone:", rpcError.message);
    }
  } catch (err) {
    console.warn("[auth] resolve_login_email_by_phone:", err);
  }

  try {
    const { data: userRows } = await admin
      .from("users")
      .select("id, email, role")
      .in("phone", variants);

    for (const row of (userRows ?? []) as Array<{
      id: string;
      email: string | null;
      role: UserRole;
    }>) {
      const priority = rolePriority(row.role);
      const canonical = await authEmailForUserId(row.id);
      addCandidate(candidates, canonical, CANONICAL_AUTH_PRIORITY);
      const profileEmail = row.email?.trim() ?? null;
      if (profileEmail && profileEmail !== canonical) {
        addCandidate(candidates, profileEmail, priority + 1);
      }
    }
  } catch (err) {
    console.warn("[auth] resolve users by phone:", err);
  }

  try {
    const { data: merchantRows } = await admin
      .from("merchants")
      .select("owner_user_id")
      .in("phone", variants);

    for (const row of (merchantRows ?? []) as Array<{
      owner_user_id: string | null;
    }>) {
      if (!isUsableUserId(row.owner_user_id)) continue;
      const canonical = await authEmailForUserId(row.owner_user_id);
      addCandidate(candidates, canonical, CANONICAL_AUTH_PRIORITY);
      try {
        const { data: ownerRow } = await admin
          .from("users")
          .select("email")
          .eq("id", row.owner_user_id)
          .maybeSingle();
        const profileEmail = (
          ownerRow as { email: string | null } | null
        )?.email?.trim();
        if (profileEmail && profileEmail !== canonical) {
          addCandidate(
            candidates,
            profileEmail,
            LOGIN_ROLE_PRIORITY.merchant + 1
          );
        }
      } catch (err) {
        console.warn("[auth] resolve merchant owner email:", err);
      }
    }
  } catch (err) {
    console.warn("[auth] resolve merchants by phone:", err);
  }

  try {
    const { data: driverRows } = await admin
      .from("drivers")
      .select("user_id")
      .in("phone", variants);

    for (const row of (driverRows ?? []) as Array<{ user_id: string | null }>) {
      if (!isUsableUserId(row.user_id)) continue;
      addCandidate(
        candidates,
        await authEmailForUserId(row.user_id),
        CANONICAL_AUTH_PRIORITY
      );
    }
  } catch (err) {
    console.warn("[auth] resolve drivers by phone:", err);
  }

  for (const synthetic of phoneAuthEmails(normalizedPhone)) {
    addCandidate(candidates, synthetic, syntheticPriority);
  }

  return sortLoginEmails(candidates);
}

/** Resolve login identifier (email or Saudi mobile) to an auth email. */
export async function resolveLoginEmail(
  identifier: string
): Promise<string | null> {
  const emails = await resolveLoginEmails(identifier);
  return emails[0] ?? null;
}

/** All plausible auth emails for a mobile/email identifier. */
export async function resolveLoginEmails(
  identifier: string
): Promise<string[]> {
  const trimmed = identifier.trim();
  if (!trimmed) return [];
  if (trimmed.includes("@")) return [trimmed];

  const phoneResult = saudiPhoneSchema.safeParse(trimmed);
  if (!phoneResult.success) return [];

  try {
    return await collectLoginEmailsByPhone(phoneResult.data);
  } catch (err) {
    console.error("[auth] resolveLoginEmails:", err);
    return [];
  }
}
