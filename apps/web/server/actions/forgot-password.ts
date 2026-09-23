"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { resolveLoginAccount } from "@/lib/auth/resolve-login-account";
import { getUserIdByAccount } from "@/lib/auth/get-user-id-by-account";
import { createAdminClient } from "@/lib/supabase/admin";
import { storePendingOtp } from "@/lib/auth/pending-otp";
import {
  isAuthenticaConfigured,
  sendRegistrationOtp,
} from "@/lib/notifications/authentica-client";
import { verifyOtpForPhone } from "@/lib/notifications/verify-otp";
import {
  forgotPasswordPhoneSchema,
  updatePasswordSchema,
  verifyForgotPasswordOtpSchema,
} from "@/lib/validations/forgot-password";
import { saudiPhoneLocalSchema } from "@/lib/validations/auth";

type ActionResult = { error?: string; success?: string; phone?: string };

const PASSWORD_RESET_COOKIE = "ajeeb_pwd_reset_verified";
const PASSWORD_RESET_MAX_AGE_SECONDS = 60 * 10;

function otpNotConfiguredMessage(locale: string): string {
  return locale === "ar"
    ? "التحقق عبر الجوال غير مفعّل حالياً."
    : "Phone verification is not configured.";
}

function accountNotFoundMessage(locale: string): string {
  return locale === "ar"
    ? "لا يوجد حساب مرتبط بهذا الرقم."
    : "No account found for this mobile number.";
}

function otpSendSuccessMessage(locale: string): string {
  return locale === "ar"
    ? "تم إرسال رمز التحقق إلى جوالك."
    : "Verification code sent to your mobile.";
}

async function setPasswordResetVerified(phone: string) {
  const cookieStore = await cookies();
  cookieStore.set(PASSWORD_RESET_COOKIE, phone, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: PASSWORD_RESET_MAX_AGE_SECONDS,
    path: "/",
  });
}

async function getPasswordResetVerifiedPhone(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(PASSWORD_RESET_COOKIE)?.value ?? null;
}

async function clearPasswordResetVerified() {
  const cookieStore = await cookies();
  cookieStore.delete(PASSWORD_RESET_COOKIE);
}

export async function sendForgotPasswordOtpAction(
  locale: string,
  phoneLocal: string
): Promise<ActionResult> {
  const parsed = forgotPasswordPhoneSchema.safeParse({ phone: phoneLocal });
  if (!parsed.success) {
    return {
      error: parsed.error.errors[0]?.message ?? "Invalid mobile number",
    };
  }

  const account = await resolveLoginAccount(parsed.data.phone);
  if (!account) {
    return { error: accountNotFoundMessage(locale) };
  }

  if (!isAuthenticaConfigured()) {
    return { error: otpNotConfiguredMessage(locale) };
  }

  await clearPasswordResetVerified();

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
    success: otpSendSuccessMessage(locale),
    phone: account.phone,
  };
}

export async function verifyForgotPasswordOtpAction(
  locale: string,
  phoneLocal: string,
  otp: string
): Promise<ActionResult> {
  const normalizedPhone = saudiPhoneLocalSchema.safeParse(phoneLocal);
  if (!normalizedPhone.success) {
    return {
      error: normalizedPhone.error.errors[0]?.message ?? "Invalid mobile number",
    };
  }

  const parsed = verifyForgotPasswordOtpSchema.safeParse({
    phone: normalizedPhone.data,
    otp,
  });

  if (!parsed.success) {
    return {
      error: parsed.error.errors[0]?.message ?? "Invalid input",
    };
  }

  const account = await resolveLoginAccount(parsed.data.phone);
  if (!account) {
    return { error: accountNotFoundMessage(locale) };
  }

  if (!isAuthenticaConfigured()) {
    return { error: otpNotConfiguredMessage(locale) };
  }

  const verified = await verifyOtpForPhone(account.phone, parsed.data.otp);
  if (!verified.ok) {
    const connectivity =
      verified.error?.toLowerCase().includes("fetch failed") ||
      verified.error?.toLowerCase().includes("abort") ||
      verified.error?.toLowerCase().includes("timeout");
    return {
      error: connectivity
        ? locale === "ar"
          ? "تعذر التحقق من الرمز. حاول مرة أخرى أو أعد إرسال الرمز."
          : "Could not verify the code. Try again or resend the code."
        : locale === "ar"
          ? "رمز التحقق غير صحيح أو منتهي الصلاحية."
          : "Invalid or expired verification code.",
    };
  }

  await setPasswordResetVerified(account.phone);

  return {
    success:
      locale === "ar"
        ? "تم التحقق من الرمز. أدخل كلمة المرور الجديدة."
        : "Code verified. Enter your new password.",
  };
}

export async function resetPasswordAction(
  locale: string,
  formData: FormData
): Promise<ActionResult | void> {
  const phoneLocal = String(formData.get("phone") ?? "");
  const normalizedPhone = saudiPhoneLocalSchema.safeParse(phoneLocal);
  if (!normalizedPhone.success) {
    return {
      error: normalizedPhone.error.errors[0]?.message ?? "Invalid mobile number",
    };
  }

  const parsed = updatePasswordSchema.safeParse({
    phone: normalizedPhone.data,
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.errors[0]?.message ?? "Invalid input",
    };
  }

  const verifiedPhone = await getPasswordResetVerifiedPhone();
  if (!verifiedPhone || verifiedPhone !== parsed.data.phone) {
    return {
      error:
        locale === "ar"
          ? "يرجى التحقق من رمز OTP أولاً."
          : "Please verify the OTP code first.",
    };
  }

  const account = await resolveLoginAccount(parsed.data.phone);
  if (!account) {
    return { error: accountNotFoundMessage(locale) };
  }

  const userId = await getUserIdByAccount(account);
  if (!userId) {
    return {
      error:
        locale === "ar"
          ? "تعذر العثور على الحساب."
          : "Could not find the account.",
    };
  }

  const admin = createAdminClient();
  const { error: updateError } = await admin.auth.admin.updateUserById(
    userId,
    { password: parsed.data.password }
  );

  if (updateError) {
    return { error: updateError.message };
  }

  await clearPasswordResetVerified();
  revalidatePath(`/${locale}`, "layout");
  redirect(`/${locale}/auth/login?reset=1`);
}

export async function resendForgotPasswordOtpAction(
  locale: string,
  phoneLocal: string
): Promise<ActionResult> {
  return sendForgotPasswordOtpAction(locale, phoneLocal);
}
