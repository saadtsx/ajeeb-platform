"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isAuthConnectivityError } from "@/lib/auth/connectivity";
import { collectSignInEmails } from "@/lib/auth/resolve-login-account";
import { syncUserProfile } from "@/lib/auth/sync-user-profile";
import type { UserRole } from "@/lib/auth/roles";
import {
  loginPathForReturnTo,
  resolveAuthRedirectPath,
  safeReturnToPath,
} from "@/lib/auth/return-to";
import {
  adminLoginSchema,
  loginPasswordSchema,
  registerSchema,
  saudiPhoneSchema,
} from "@/lib/validations/auth";

function authConnectivityMessage(locale: string): string {
  return locale === "ar"
    ? "تعذر الاتصال بخادم المصادقة. يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى."
    : "Unable to reach authentication server. Please check internet connection and try again.";
}

function unexpectedSignInMessage(locale: string): string {
  return locale === "ar"
    ? "تعذر تسجيل الدخول. حاول مرة أخرى."
    : "Could not sign in. Please try again.";
}

function isPlausibleAuthEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function signUpAction(
  locale: string,
  formData: FormData
): Promise<{ error?: string; success?: string } | void> {
  const parsed = registerSchema.safeParse({
    email: formData.get("email") || undefined,
    password: formData.get("password"),
    fullName: formData.get("fullName"),
    phone: formData.get("phone"),
  });

  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Invalid input" };
  }

  if (!parsed.data.email) {
    return {
      error:
        locale === "ar"
          ? "أدخل بريداً إلكترونياً صالحاً."
          : "Enter a valid email address.",
    };
  }

  const supabase = await createClient();
  let data;
  let error;
  try {
    const result = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: { full_name: parsed.data.fullName },
      },
    });
    data = result.data;
    error = result.error;
  } catch (err) {
    if (isAuthConnectivityError(err)) {
      console.error("[auth] signUp connectivity error:", err);
      return { error: authConnectivityMessage(locale) };
    }
    throw err;
  }

  if (error) {
    if (isAuthConnectivityError(error)) {
      console.error("[auth] signUp connectivity error:", error);
      return { error: authConnectivityMessage(locale) };
    }
    return { error: error.message };
  }

  if (data.user && !data.session) {
    return {
      success:
        locale === "ar"
          ? "تحقق من بريدك الإلكتروني لتفعيل الحساب، ثم سجّل الدخول."
          : "Check your email to confirm your account, then sign in.",
    };
  }

  if (data.user) {
    const synced = await syncUserProfile({
      fullName: parsed.data.fullName,
      phone: parsed.data.phone,
      locale,
      supabase,
    });
    if (synced.error) {
      return { error: synced.error };
    }
    revalidatePath(`/${locale}`, "layout");
    redirectAfterAuth(
      locale,
      synced.user?.role ?? "customer",
      safeReturnTo(formData.get("returnTo"))
    );
    return;
  }

  revalidatePath(`/${locale}`, "layout");
  redirectAfterAuth(locale, "customer", safeReturnTo(formData.get("returnTo")));
}

function safeReturnTo(value: FormDataEntryValue | null): string | null {
  return safeReturnToPath(typeof value === "string" ? value : null);
}

function redirectAfterAuth(locale: string, role: string, returnTo?: string | null) {
  redirect(resolveAuthRedirectPath(locale, role, returnTo));
}

export async function signInAction(
  locale: string,
  formData: FormData
): Promise<{ error?: string; redirectTo?: string }> {
  const parsed = loginPasswordSchema.safeParse({
    identifier: formData.get("identifier"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.errors[0]?.message ?? "Invalid input" };
  }

  let loginEmails: string[];
  try {
    loginEmails = await collectSignInEmails(parsed.data.identifier);
  } catch (err) {
    console.error("[auth] signIn collectSignInEmails:", err);
    return { error: unexpectedSignInMessage(locale) };
  }

  const emails = loginEmails.filter(isPlausibleAuthEmail);
  if (!emails.length) {
    return {
      error:
        locale === "ar"
          ? "تعذر العثور على حساب بهذا البريد أو الجوال."
          : "No account found for this email or mobile number.",
    };
  }

  const supabase = await createClient();
  let signedIn = false;
  for (const email of emails) {
    try {
      const result = await supabase.auth.signInWithPassword({
        email,
        password: parsed.data.password,
      });
      if (!result.error) {
        signedIn = true;
        break;
      }
      if (isAuthConnectivityError(result.error)) {
        console.error("[auth] signIn connectivity error:", result.error);
        return { error: authConnectivityMessage(locale) };
      }
    } catch (err) {
      if (isAuthConnectivityError(err)) {
        console.error("[auth] signIn connectivity error:", err);
        return { error: authConnectivityMessage(locale) };
      }
      console.error("[auth] signIn signInWithPassword:", email, err);
    }
  }

  if (!signedIn) {
    return {
      error:
        locale === "ar"
          ? "البريد/الجوال أو كلمة المرور غير صحيحة."
          : "Incorrect email/mobile or password.",
    };
  }

  const phoneResult = saudiPhoneSchema.safeParse(parsed.data.identifier);
  let synced;
  try {
    synced = await syncUserProfile({
      locale,
      supabase,
      phone: phoneResult.success ? phoneResult.data : undefined,
    });
  } catch (err) {
    if (isAuthConnectivityError(err)) {
      console.error("[auth] signIn syncUserProfile connectivity error:", err);
      return { error: authConnectivityMessage(locale) };
    }
    console.error("[auth] signIn syncUserProfile:", err);
    return { error: unexpectedSignInMessage(locale) };
  }
  if (synced.error) {
    return { error: synced.error };
  }

  revalidatePath(`/${locale}`, "layout");
  return {
    redirectTo: resolveAuthRedirectPath(
      locale,
      synced.user?.role ?? "customer",
      safeReturnTo(formData.get("returnTo"))
    ),
  };
}

export async function signInAdminAction(
  locale: string,
  formData: FormData
): Promise<{ error?: string } | void> {
  const parsed = adminLoginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      error:
        locale === "ar"
          ? "أدخل بريداً إلكترونياً وكلمة مرور صالحين."
          : "Enter a valid email and password.",
    };
  }

  const supabase = await createClient();
  let error;
  try {
    const result = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });
    error = result.error;
  } catch (err) {
    if (isAuthConnectivityError(err)) {
      console.error("[auth] admin signIn connectivity error:", err);
      return { error: authConnectivityMessage(locale) };
    }
    throw err;
  }

  if (error) {
    if (isAuthConnectivityError(error)) {
      console.error("[auth] admin signIn connectivity error:", error);
      return { error: authConnectivityMessage(locale) };
    }
    return {
      error:
        locale === "ar"
          ? "البريد الإلكتروني أو كلمة المرور غير صحيحة."
          : "Incorrect email or password.",
    };
  }

  const synced = await syncUserProfile({ locale, supabase });
  if (synced.error) {
    await supabase.auth.signOut();
    return { error: synced.error };
  }

  if (synced.user?.role !== "admin") {
    await supabase.auth.signOut();
    return {
      error:
        locale === "ar"
          ? "البريد الإلكتروني أو كلمة المرور غير صحيحة."
          : "Incorrect email or password.",
    };
  }

  revalidatePath(`/${locale}`, "layout");
  redirectAfterAuth(
    locale,
    "admin",
    safeReturnTo(formData.get("returnTo"))
  );
}

export async function signOutAction(
  locale: string,
  formData?: FormData
): Promise<{ redirectTo: string }> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath(`/${locale}`, "layout");
  const redirectTo =
    formData?.get("signOutTo") === "admin"
      ? `/${locale}/admin/login`
      : `/${locale}/auth/login`;
  return { redirectTo };
}

export async function signOutToLoginAction(
  formData: FormData
): Promise<{ redirectTo: string }> {
  const locale = String(formData.get("locale") ?? "ar");
  const returnTo = safeReturnTo(formData.get("returnTo"));
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath(`/${locale}`, "layout");
  const qs = returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : "";
  return { redirectTo: `${loginPathForReturnTo(locale, returnTo)}${qs}` };
}
