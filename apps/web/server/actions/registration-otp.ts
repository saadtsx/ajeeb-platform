"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { syncUserProfile } from "@/lib/auth/sync-user-profile";
import { storePendingOtp } from "@/lib/auth/pending-otp";
import { ROLE_HOME_PATH } from "@/lib/auth/roles";
import type { UserRole } from "@/lib/auth/roles";
import { roleCanAccessPath, safeReturnToPath } from "@/lib/auth/return-to";
import {
  isAuthenticaConfigured,
  sendRegistrationOtp,
} from "@/lib/notifications/authentica-client";
import { verifyOtpForPhone } from "@/lib/notifications/verify-otp";
import { saudiPhoneSchema } from "@/lib/validations/auth";
import {
  customerRegistrationSchema,
  merchantAccountDetailsSchema,
  merchantAccountRegistrationSchema,
} from "@/lib/validations/registration-otp";
import { driverSelfRegisterSchema } from "@/lib/validations/register-driver";
import { phoneAuthEmail } from "@/lib/auth/phone-auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

type ActionResult = { error?: string; success?: string; channel?: string };

function redirectAfterAuth(
  locale: string,
  role: string,
  returnTo?: string | null
) {
  const safe = safeReturnToPath(returnTo ?? null);
  if (safe && roleCanAccessPath(role as UserRole, safe)) {
    redirect(safe);
  }
  const path = ROLE_HOME_PATH[role as keyof typeof ROLE_HOME_PATH] ?? "/";
  if (path === "/" || path === "") {
    redirect(`/${locale}`);
  }
  redirect(`/${locale}${path}`);
}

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

async function assertPhoneAvailable(
  phone: string,
  locale: string
): Promise<ActionResult | null> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("users")
    .select("id")
    .eq("phone", phone)
    .maybeSingle();

  if (data) {
    return {
      error:
        locale === "ar"
          ? "رقم الجوال مسجّل مسبقاً."
          : "This mobile number is already registered.",
    };
  }
  return null;
}

async function verifyOtpOrError(
  phone: string,
  otp: string,
  locale: string
): Promise<ActionResult | null> {
  if (!isAuthenticaConfigured()) {
    return { error: otpNotConfiguredMessage(locale) };
  }

  const verified = await verifyOtpForPhone(phone, otp);
  if (!verified.ok) {
    return {
      error:
        locale === "ar"
          ? "رمز التحقق غير صحيح أو منتهي الصلاحية."
          : "Invalid or expired verification code.",
    };
  }
  return null;
}

function registrationAuthEmail(phone: string, email?: string): string {
  if (email?.trim()) {
    return email.trim();
  }
  return phoneAuthEmail(phone);
}

async function assertEmailAvailable(
  email: string,
  locale: string
): Promise<ActionResult | null> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("users")
    .select("id")
    .eq("email", email)
    .maybeSingle();

  if (data) {
    return {
      error:
        locale === "ar"
          ? "البريد الإلكتروني مسجّل مسبقاً."
          : "This email is already registered.",
    };
  }
  return null;
}

function parseMerchantDetails(formData: FormData) {
  return merchantAccountDetailsSchema.safeParse({
    ownerName: formData.get("ownerName"),
    shopName: formData.get("shopName"),
    phone: formData.get("phone"),
    email: formData.get("email"),
    password: formData.get("password"),
    commercialRegistrationNumber: formData.get("commercialRegistrationNumber"),
  });
}

export async function sendMerchantRegistrationOtpAction(
  locale: string,
  formData: FormData
): Promise<ActionResult> {
  const parsed = parseMerchantDetails(formData);
  if (!parsed.success) {
    return {
      error: parsed.error.errors[0]?.message ?? "Invalid input",
    };
  }

  const { phone, email, password } = parsed.data;
  const authEmail = registrationAuthEmail(phone, email);

  if (!isAuthenticaConfigured()) {
    return { error: otpNotConfiguredMessage(locale) };
  }

  const phoneTaken = await assertPhoneAvailable(phone, locale);
  if (phoneTaken) return phoneTaken;

  const emailTaken = await assertEmailAvailable(authEmail, locale);
  if (emailTaken) return emailTaken;

  const result = await sendRegistrationOtp(phone);
  if (!result.ok) {
    return {
      error:
        locale === "ar"
          ? "تعذر إرسال رمز التحقق. حاول مرة أخرى."
          : "Could not send verification code. Please try again.",
    };
  }

  await storePendingOtp(phone, result.otp);

  return {
    success: otpSendSuccessMessage(locale, result.channel),
    channel: result.channel,
  };
}

export async function sendRegistrationOtpAction(
  locale: string,
  phone: string
): Promise<ActionResult> {
  const parsed = saudiPhoneSchema.safeParse(phone);
  if (!parsed.success) {
    return {
      error:
        locale === "ar"
          ? "رقم الجوال غير صالح."
          : "Invalid mobile number.",
    };
  }

  if (!isAuthenticaConfigured()) {
    return { error: otpNotConfiguredMessage(locale) };
  }

  const taken = await assertPhoneAvailable(parsed.data, locale);
  if (taken) return taken;

  const result = await sendRegistrationOtp(parsed.data);
  if (!result.ok) {
    return {
      error:
        locale === "ar"
          ? "تعذر إرسال رمز التحقق. حاول مرة أخرى."
          : "Could not send verification code. Please try again.",
    };
  }

  await storePendingOtp(parsed.data, result.otp);

  return {
    success: otpSendSuccessMessage(locale, result.channel),
    channel: result.channel,
  };
}

export async function completeCustomerRegistrationAction(
  locale: string,
  formData: FormData
): Promise<ActionResult | void> {
  const parsed = customerRegistrationSchema.safeParse({
    fullName: formData.get("fullName"),
    phone: formData.get("phone"),
    email: formData.get("email") || undefined,
    password: formData.get("password"),
    otp: formData.get("otp"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.errors[0]?.message ?? "Invalid input",
    };
  }

  const { fullName, phone, email, password, otp } = parsed.data;
  const authEmail = registrationAuthEmail(phone, email);

  const otpError = await verifyOtpOrError(phone, otp, locale);
  if (otpError) return otpError;

  const taken = await assertPhoneAvailable(phone, locale);
  if (taken) return taken;

  const emailTaken = await assertEmailAvailable(authEmail, locale);
  if (emailTaken) return emailTaken;

  const admin = createAdminClient();
  const { data: created, error: createError } =
    await admin.auth.admin.createUser({
      email: authEmail,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, phone },
    });

  if (createError || !created.user) {
    return {
      error:
        createError?.message ??
        (locale === "ar"
          ? "تعذر إنشاء الحساب."
          : "Could not create your account."),
    };
  }

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: authEmail,
    password,
  });

  if (signInError) {
    return {
      success:
        locale === "ar"
          ? "تم إنشاء حسابك. سجّل الدخول برقم الجوال أو البريد."
          : "Account created. Sign in with your mobile number or email.",
    };
  }

  const synced = await syncUserProfile({
    fullName,
    phone,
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
    safeReturnToPath(String(formData.get("returnTo") ?? ""))
  );
}

export async function completeMerchantRegistrationAction(
  locale: string,
  formData: FormData
): Promise<ActionResult | void> {
  const parsed = merchantAccountRegistrationSchema.safeParse({
    ownerName: formData.get("ownerName"),
    shopName: formData.get("shopName"),
    phone: formData.get("phone"),
    email: formData.get("email"),
    password: formData.get("password"),
    commercialRegistrationNumber: formData.get("commercialRegistrationNumber"),
    otp: formData.get("otp"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.errors[0]?.message ?? "Invalid input",
    };
  }

  const {
    ownerName,
    shopName,
    phone,
    email,
    password,
    commercialRegistrationNumber,
    otp,
  } = parsed.data;

  const otpError = await verifyOtpOrError(phone, otp, locale);
  if (otpError) return otpError;

  const taken = await assertPhoneAvailable(phone, locale);
  if (taken) return taken;

  let authEmail = registrationAuthEmail(phone, email);
  const emailTaken = await assertEmailAvailable(authEmail, locale);
  if (emailTaken) return emailTaken;

  const admin = createAdminClient();

  let created = await admin.auth.admin.createUser({
    email: authEmail,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: ownerName,
      phone,
      shop_name: shopName,
      commercial_registration_number: commercialRegistrationNumber,
      contact_email: email && email !== authEmail ? email : null,
    },
  });

  if ((created.error || !created.data.user) && email) {
    authEmail = registrationAuthEmail(phone);
    created = await admin.auth.admin.createUser({
      email: authEmail,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: ownerName,
        phone,
        shop_name: shopName,
        commercial_registration_number: commercialRegistrationNumber,
        contact_email: email,
      },
    });
  }

  if (created.error || !created.data.user) {
    return {
      error:
        created.error?.message ??
        (locale === "ar"
          ? "تعذر إنشاء حساب التاجر."
          : "Could not create the merchant account."),
    };
  }

  const shopTypeIds = formData
    .getAll("shopTypeIds")
    .map((value) => (typeof value === "string" ? value : ""))
    .filter(Boolean);
  if (shopTypeIds.length > 0) {
    const { error: metadataError } = await admin.auth.admin.updateUserById(
      created.data.user.id,
      {
        user_metadata: {
          ...created.data.user.user_metadata,
          shop_type_ids: shopTypeIds,
        },
      }
    );
    if (metadataError) {
      console.warn("[auth] merchant shop_type_ids metadata:", metadataError.message);
    }
  }

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: authEmail,
    password,
  });

  if (signInError) {
    return {
      success:
        locale === "ar"
          ? "تم إنشاء حسابك. سجّل الدخول برقم الجوال أو البريد."
          : "Account created. Sign in with your mobile or email.",
    };
  }

  const synced = await syncUserProfile({
    fullName: ownerName,
    phone,
    locale,
    supabase,
  });
  if (synced.error) {
    return { error: synced.error };
  }

  revalidatePath(`/${locale}`, "layout");
  redirect(`/${locale}/become-merchant`);
}

export async function completeDriverRegistrationAction(
  locale: string,
  formData: FormData
): Promise<ActionResult | void> {
  const parsed = driverSelfRegisterSchema.safeParse({
    fullName: formData.get("fullName"),
    phone: formData.get("phone"),
    email: formData.get("email") || undefined,
    password: formData.get("password"),
    vehicleType: formData.get("vehicleType"),
    idProofType: formData.get("idProofType"),
    otp: formData.get("otp"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.errors[0]?.message ?? "Invalid input",
    };
  }

  const { fullName, phone, email, password, vehicleType, idProofType, otp } =
    parsed.data;

  const otpError = await verifyOtpOrError(phone, otp, locale);
  if (otpError) return otpError;

  const taken = await assertPhoneAvailable(phone, locale);
  if (taken) return taken;

  const authEmail = registrationAuthEmail(phone, email);
  const admin = createAdminClient();
  const driverId = randomUUID();

  const { data: created, error: createError } =
    await admin.auth.admin.createUser({
      email: authEmail,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, phone },
    });

  if (createError || !created.user) {
    return {
      error:
        createError?.message ??
        (locale === "ar"
          ? "تعذر إنشاء حساب السائق."
          : "Could not create the driver account."),
    };
  }

  const userId = created.user.id;

  await admin.from("users").delete().eq("id", userId);

  const { error: userError } = await admin.from("users").insert({
    id: userId,
    email: authEmail,
    full_name: fullName,
    phone,
    role: "driver",
    locale: locale === "ar" ? "ar" : "en",
  } as never);

  if (userError) {
    await admin.auth.admin.deleteUser(userId);
    return {
      error:
        locale === "ar"
          ? "تعذر إعداد ملف السائق."
          : "Could not set up the driver profile.",
    };
  }

  const { error: driverError } = await admin.from("drivers").insert({
    id: driverId,
    user_id: userId,
    full_name: fullName,
    phone,
    vehicle_type: vehicleType,
    id_proof_type: idProofType,
    status: "pending",
    is_available: false,
    approved_for_all_merchants: false,
  } as never);

  if (driverError) {
    await admin.auth.admin.deleteUser(userId);
    return {
      error:
        driverError.message ||
        (locale === "ar"
          ? "تعذر حفظ بيانات السائق."
          : "Could not save the driver record."),
    };
  }

  revalidatePath(`/${locale}`, "layout");
  redirect(`/${locale}/auth/login?registered=driver`);
}
