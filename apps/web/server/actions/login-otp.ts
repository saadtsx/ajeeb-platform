"use server";

import { revalidatePath } from "next/cache";
import { establishSessionForEmail } from "@/lib/auth/establish-session";
import { resolveLoginAccount } from "@/lib/auth/resolve-login-account";
import { resolveAuthRedirectPath, safeReturnToPath } from "@/lib/auth/return-to";
import { syncUserProfile } from "@/lib/auth/sync-user-profile";
import { storePendingOtp } from "@/lib/auth/pending-otp";
import {
  isAuthenticaConfigured,
  sendRegistrationOtp,
} from "@/lib/notifications/authentica-client";
import { verifyOtpForPhone } from "@/lib/notifications/verify-otp";
import { createClient } from "@/lib/supabase/server";
import { loginIdentifierSchema, loginOtpSchema } from "@/lib/validations/auth";

type ActionResult = {
  error?: string;
  success?: string;
  channel?: string;
  phone?: string;
  redirectTo?: string;
};

function otpNotConfiguredMessage(locale: string): string {
  return locale === "ar"
    ? "التحقق عبر الجوال غير مفعّل حالياً."
    : "Phone verification is not configured.";
}

function otpSendSuccessMessage(
  locale: string,
  channel: "sms" | "whatsapp"
): string {
  if (locale === "ar") {
    return channel === "whatsapp"
      ? "تم إرسال رمز التحقق عبر واتساب."
      : "تم إرسال رمز التحقق عبر الرسائل النصية.";
  }
  return channel === "whatsapp"
    ? "Verification code sent via WhatsApp."
    : "Verification code sent via SMS.";
}

function accountNotFoundMessage(locale: string): string {
  return locale === "ar"
    ? "تعذر العثور على حساب بهذا البريد أو الجوال."
    : "No account found for this email or mobile number.";
}

export async function sendLoginOtpAction(
  locale: string,
  identifier: string
): Promise<ActionResult> {
  const parsed = loginIdentifierSchema.safeParse({ identifier });
  if (!parsed.success) {
    return {
      error: parsed.error.errors[0]?.message ?? "Invalid input",
    };
  }

  const account = await resolveLoginAccount(parsed.data.identifier);
  if (!account) {
    return { error: accountNotFoundMessage(locale) };
  }

  if (!isAuthenticaConfigured()) {
    return { error: otpNotConfiguredMessage(locale) };
  }

  const result = await sendRegistrationOtp(account.phone);
  if (!result.ok) {
    return {
      error:
        locale === "ar"
          ? "تعذر إرسال رمز التحقق. حاول مرة أخرى."
          : "Could not send verification code. Please try again.",
    };
  }

  await storePendingOtp(account.phone, result.otp);

  return {
    success: otpSendSuccessMessage(locale, result.channel),
    channel: result.channel,
    phone: account.phone,
  };
}

export async function verifyLoginOtpAction(
  locale: string,
  formData: FormData
): Promise<ActionResult> {
  const parsed = loginOtpSchema.safeParse({
    identifier: formData.get("identifier"),
    otp: formData.get("otp"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.errors[0]?.message ?? "Invalid input",
    };
  }

  const account = await resolveLoginAccount(parsed.data.identifier);
  if (!account) {
    return { error: accountNotFoundMessage(locale) };
  }

  if (!isAuthenticaConfigured()) {
    return { error: otpNotConfiguredMessage(locale) };
  }

  const verified = await verifyOtpForPhone(account.phone, parsed.data.otp);
  if (!verified.ok) {
    return {
      error:
        locale === "ar"
          ? "رمز التحقق غير صحيح أو منتهي الصلاحية."
          : "Invalid or expired verification code.",
    };
  }

  const sessionResult = await establishSessionForEmail(account.authEmail);
  if (sessionResult.error) {
    return { error: sessionResult.error };
  }

  const supabase = await createClient();
  const synced = await syncUserProfile({ locale, supabase });
  if (synced.error) {
    return { error: synced.error };
  }

  revalidatePath(`/${locale}`, "layout");
  revalidatePath(`/${locale}/merchant`);
  revalidatePath(`/${locale}/auth/login`);
  return {
    redirectTo: resolveAuthRedirectPath(
      locale,
      synced.user?.role ?? "customer",
      safeReturnToPath(String(formData.get("returnTo") ?? ""))
    ),
  };
}
