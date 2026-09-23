import { createClient } from "@/lib/supabase/server";
import { isAuthConnectivityError } from "./connectivity";
import type { UserRole } from "./roles";
type ServerSupabaseClient = Awaited<ReturnType<typeof createClient>>;

function isUniqueViolation(error: { code?: string; message?: string } | null) {
  if (!error) return false;
  return (
    error.code === "23505" ||
    /users_pkey|duplicate key/i.test(error.message ?? "")
  );
}

export async function syncUserProfile(opts?: {
  fullName?: string;
  phone?: string;
  locale?: string;
  /** Reuse the client that just signed in so the session JWT is available. */
  supabase?: ServerSupabaseClient;
}) {
  const supabase = opts?.supabase ?? (await createClient());
  let user;
  try {
    const result = await supabase.auth.getUser();
    if (result.error) {
      if (isAuthConnectivityError(result.error)) {
        console.error("[auth] syncUserProfile connectivity error:", result.error);
        return { error: "Not authenticated" as const };
      }
      return { error: "Not authenticated" as const };
    }
    user = result.data.user;
  } catch (err) {
    if (isAuthConnectivityError(err)) {
      console.error("[auth] syncUserProfile connectivity error:", err);
      return { error: "Not authenticated" as const };
    }
    throw err;
  }

  if (!user) {
    return { error: "Not authenticated" as const };
  }
  const { data: existingRow, error: selectError } = await supabase
    .from("users")
    .select("id, role, full_name, phone, email, locale")
    .eq("id", user.id)
    .maybeSingle();

  if (selectError) {
    console.error("[auth] syncUserProfile select:", selectError.message);
  }

  const existing = existingRow as {
    role: UserRole;
    full_name: string | null;
    phone: string | null;
    locale: string | null;
  } | null;

  const email = user.email ?? null;
  const rawPhone = opts?.phone ?? user.phone ?? existing?.phone ?? null;
  const phone =
    typeof rawPhone === "string" ? rawPhone.replace(/\s/g, "") || null : null;
  const fullName =
    opts?.fullName ??
    existing?.full_name ??
    (user.user_metadata?.full_name as string | undefined) ??
    "";
  const locale = opts?.locale ?? existing?.locale ?? "ar";

  if (!existing) {
    const { error: insertError } = await supabase.from("users").insert({
      id: user.id,
      role: "customer" as UserRole,
      email,
      phone,
      full_name: fullName,
      locale,
    } as never);

    // handle_new_user trigger (or a parallel request) may already have the row
    if (insertError && !isUniqueViolation(insertError)) {
      return { error: insertError.message };
    }

    if (!insertError) {
      return { user: { id: user.id, role: "customer" as UserRole } };
    }
  }

  const { data: updatedRow, error: updateError } = await supabase
    .from("users")
    .update({
      email,
      phone,
      full_name: fullName || existing?.full_name || "",
      locale,
    } as never)
    .eq("id", user.id)
    .select("role")
    .maybeSingle();

  if (updateError) {
    return { error: updateError.message };
  }

  if (updatedRow) {
    return {
      user: {
        id: user.id,
        role: (updatedRow as { role: UserRole }).role,
      },
    };
  }

  // Duplicate insert raced the trigger; role select after update returned nothing
  const { data: retryRow } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (!retryRow) {
    return { error: "Profile sync failed" };
  }

  return {
    user: { id: user.id, role: (retryRow as { role: UserRole }).role },
  };
}
