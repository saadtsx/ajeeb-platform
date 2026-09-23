"use server";

import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth/get-session";
import { errorMessage } from "@/lib/errors/messages";
import { registerDriverSchema } from "@/lib/validations/register-driver";
import { createAdminClient } from "@/lib/supabase/admin";
import { phoneAuthEmail } from "@/lib/auth/phone-auth";
import { getMerchantForOwner } from "@/server/queries/merchants";

const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "application/pdf",
]);

function fileExtension(file: File): string {
  const fromName = file.name.split(".").pop()?.toLowerCase();
  if (fromName && /^[a-z0-9]{2,5}$/.test(fromName)) return fromName;
  if (file.type === "application/pdf") return "pdf";
  if (file.type === "image/png") return "png";
  if (file.type === "image/webp") return "webp";
  if (file.type === "image/heic") return "heic";
  return "jpg";
}

function validateUpload(
  file: File | null,
  locale: string,
  labelEn: string,
  labelAr: string
): { error?: string; file?: File } {
  if (!file || file.size === 0) {
    return {
      error:
        locale === "ar"
          ? `يرجى رفع ${labelAr}.`
          : `Please upload ${labelEn}.`,
    };
  }
  if (!ALLOWED_MIME.has(file.type)) {
    return {
      error:
        locale === "ar"
          ? `صيغة ${labelAr} غير مدعومة. استخدم JPEG أو PNG أو PDF.`
          : `${labelEn} must be JPEG, PNG, or PDF.`,
    };
  }
  return { file };
}

export async function registerDriverAction(
  locale: string,
  formData: FormData
): Promise<{ error?: string; success?: string }> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "merchant" && session.role !== "admin") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const merchant = await getMerchantForOwner(session.id);
  if (!merchant) {
    return {
      error:
        locale === "ar"
          ? "لم يتم العثور على متجر مرتبط بحسابك."
          : "No store is linked to your account.",
    };
  }

  const acceptedTerms = formData.get("acceptTerms");
  if (acceptedTerms !== "on") {
    return {
      error:
        locale === "ar"
          ? "يجب الموافقة على الشروط والأحكام لتسجيل السائق."
          : "Accept the terms and conditions to register the driver.",
    };
  }

  const parsed = registerDriverSchema.safeParse({
    fullName: formData.get("fullName"),
    phone: formData.get("phone"),
    email: formData.get("email"),
    password: formData.get("password"),
    vehicleType: formData.get("vehicleType"),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.errors[0]?.message ?? "Invalid input",
    };
  }

  const licenseCheck = validateUpload(
    formData.get("license") as File | null,
    locale,
    "driver license",
    "رخصة القيادة"
  );
  if (licenseCheck.error || !licenseCheck.file) {
    return { error: licenseCheck.error };
  }

  const idProofCheck = validateUpload(
    formData.get("idProof") as File | null,
    locale,
    "Driver Aqama",
    "إقامة السائق"
  );
  if (idProofCheck.error || !idProofCheck.file) {
    return { error: idProofCheck.error };
  }

  const admin = createAdminClient();
  const { fullName, phone, email, password, vehicleType } = parsed.data;
  const authEmail = email ?? phoneAuthEmail(phone);

  const { data: created, error: createError } =
    await admin.auth.admin.createUser({
      email: authEmail,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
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
  const driverId = randomUUID();

  // handle_new_user inserts role=customer; replace with a driver profile.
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

  const licensePath = `${driverId}/license-${Date.now()}.${fileExtension(licenseCheck.file)}`;
  const idProofPath = `${driverId}/id-proof-${Date.now()}.${fileExtension(idProofCheck.file)}`;

  const { error: licenseUploadError } = await admin.storage
    .from("driver-documents")
    .upload(licensePath, licenseCheck.file, {
      upsert: false,
      contentType: licenseCheck.file.type,
    });

  if (licenseUploadError) {
    await admin.auth.admin.deleteUser(userId);
    return {
      error:
        locale === "ar"
          ? "تعذر رفع رخصة القيادة."
          : "Could not upload the driver license.",
    };
  }

  const { error: idProofUploadError } = await admin.storage
    .from("driver-documents")
    .upload(idProofPath, idProofCheck.file, {
      upsert: false,
      contentType: idProofCheck.file.type,
    });

  if (idProofUploadError) {
    await admin.storage.from("driver-documents").remove([licensePath]);
    await admin.auth.admin.deleteUser(userId);
    return {
      error:
        locale === "ar"
          ? "تعذر رفع إثبات الهوية."
          : "Could not upload the ID proof.",
    };
  }

  const { error: driverError } = await admin.from("drivers").insert({
    id: driverId,
    user_id: userId,
    merchant_id: merchant.id,
    full_name: fullName,
    phone,
    vehicle_type: vehicleType,
    license_url: licensePath,
    id_proof_url: idProofPath,
    status: "active",
    is_available: false,
    approved_for_all_merchants: false,
  } as never);

  if (driverError) {
    await admin.storage
      .from("driver-documents")
      .remove([licensePath, idProofPath]);
    await admin.auth.admin.deleteUser(userId);
    return {
      error:
        driverError.message ||
        (locale === "ar"
          ? "تعذر حفظ بيانات السائق."
          : "Could not save the driver record."),
    };
  }

  revalidatePath(`/${locale}/merchant/drivers`);
  revalidatePath(`/${locale}/merchant/add-driver`);
  revalidatePath(`/${locale}/admin/drivers`);

  return {
    success:
      locale === "ar"
        ? "تم تسجيل السائق بنجاح."
        : "Driver registered successfully",
  };
}
