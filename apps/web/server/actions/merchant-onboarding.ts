"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionUser } from "@/lib/auth/get-session";
import { merchantStoreSchema } from "@/lib/validations/merchant-onboarding";
import {
  fileExtension,
  parseOwnerIdType,
  parseShopRegistrationType,
  validateMerchantDocument,
  validateMerchantImage,
} from "@/lib/merchants/upload-documents";

function mapRpcError(code: string, locale: string): string {
  const ar = locale === "ar";
  const messages: Record<string, [string, string]> = {
    not_authenticated: ["يجب تسجيل الدخول.", "You must be signed in."],
    user_not_found: ["لم يتم العثور على المستخدم.", "User profile not found."],
    invalid_role: [
      "لا يمكن إنشاء متجر بهذا الدور.",
      "This account role cannot create a store.",
    ],
    merchant_already_exists: [
      "لديك متجر مرتبط بالفعل.",
      "You already have a store linked to your account.",
    ],
    invalid_business_name: ["اسم المتجر غير صالح.", "Invalid store name."],
    invalid_phone: ["رقم الجوال غير صالح.", "Invalid phone number."],
    invalid_city: ["المدينة غير صالحة.", "Invalid city."],
    invalid_location: ["موقع المتجر غير صالح.", "Invalid store location."],
    invalid_radius: ["نطاق الخدمة غير صالح.", "Invalid service radius."],
    invalid_delivery_settings: [
      "إعدادات التوصيل غير صالحة.",
      "Invalid delivery settings.",
    ],
  };
  const pair = messages[code];
  if (pair) return ar ? pair[0] : pair[1];
  return ar ? "تعذر إنشاء المتجر." : "Could not create store.";
}

export async function createMerchantStoreAction(
  locale: string,
  formData: FormData
): Promise<{ error?: string } | void> {
  const session = await getSessionUser();
  if (!session) {
    return {
      error: locale === "ar" ? "يجب تسجيل الدخول." : "You must be signed in.",
    };
  }

  if (session.role !== "customer" && session.role !== "merchant") {
    return {
      error:
        locale === "ar"
          ? "لا يمكن إنشاء متجر بهذا الدور."
          : "This account role cannot create a store.",
    };
  }

  const ownerIdType = parseOwnerIdType(formData.get("ownerIdType"));
  const shopRegistrationType =
    parseShopRegistrationType(formData.get("shopRegistrationType")) ??
    "commercial_registration";

  if (!ownerIdType) {
    return {
      error:
        locale === "ar"
          ? "اختر نوع هوية المالك (مواطن أو مقيم)."
          : "Select owner ID type (Saudi citizen or resident).",
    };
  }

  const ownerIdCheck = validateMerchantDocument(
    formData.get("ownerIdDocument") as File | null,
    locale,
    ownerIdType === "civil_id"
      ? "Saudi National ID"
      : "Iqama / Resident ID",
    ownerIdType === "civil_id" ? "الهوية الوطنية" : "الإقامة / هوية مقيم"
  );
  if (ownerIdCheck.error || !ownerIdCheck.file) {
    return { error: ownerIdCheck.error };
  }

  const addressProofCheck = validateMerchantDocument(
    formData.get("addressProofDocument") as File | null,
    locale,
    "proof of address (National Address)",
    "إثبات العنوان (العنوان الوطني)"
  );
  if (addressProofCheck.error || !addressProofCheck.file) {
    return { error: addressProofCheck.error };
  }

  const commercialRegCheck = validateMerchantDocument(
    formData.get("commercialRegistrationDocument") as File | null,
    locale,
    "Shop Commercial Registration",
    "شهادة السجل التجاري"
  );
  if (commercialRegCheck.error || !commercialRegCheck.file) {
    return { error: commercialRegCheck.error };
  }

  const municipalLicenseCheck = validateMerchantDocument(
    formData.get("municipalLicenseDocument") as File | null,
    locale,
    "Municipal (Balady) License",
    "رخصة بلدية"
  );
  if (municipalLicenseCheck.error || !municipalLicenseCheck.file) {
    return { error: municipalLicenseCheck.error };
  }

  const shopOutsidePhotoCheck = validateMerchantImage(
    formData.get("shopOutsidePhoto") as File | null,
    locale,
    "shop outside photo",
    "صورة خارجية للمتجر"
  );
  if (shopOutsidePhotoCheck.error || !shopOutsidePhotoCheck.file) {
    return { error: shopOutsidePhotoCheck.error };
  }

  const brandLogoCheck = validateMerchantImage(
    formData.get("brandLogo") as File | null,
    locale,
    "brand logo / profile picture",
    "شعار العلامة / صورة الملف التجاري"
  );
  if (brandLogoCheck.error || !brandLogoCheck.file) {
    return { error: brandLogoCheck.error };
  }

  const shopTypeRaw = formData.getAll("shopTypeIds");
  const shopTypeIds = shopTypeRaw
    .map((value) => (typeof value === "string" ? value : ""))
    .filter(Boolean);

  const parsed = merchantStoreSchema.safeParse({
    businessName: formData.get("businessName"),
    businessNameAr: formData.get("businessNameAr") || undefined,
    phone: formData.get("phone"),
    commercialRegistrationNumber:
      formData.get("commercialRegistrationNumber") || undefined,
    nationalAddressShortCode: formData.get("nationalAddressShortCode") || undefined,
    city: formData.get("city"),
    addressLine: formData.get("addressLine") || undefined,
    lat: Number(formData.get("lat")),
    lng: Number(formData.get("lng")),
    serviceRadiusKm: formData.get("serviceRadiusKm"),
    deliveryFeeSar: formData.get("deliveryFeeSar"),
    minOrderSar: formData.get("minOrderSar"),
    freeDeliveryThresholdSar: formData.get("freeDeliveryThresholdSar"),
    shopTypeIds,
    categoryId: formData.get("categoryId") || undefined,
    ownerIdType,
    shopRegistrationType,
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.errors[0]?.message ??
        (locale === "ar" ? "بيانات غير صالحة." : "Invalid input."),
    };
  }

  const data = parsed.data;
  const supabase = await createClient();

  const addressLine = data.nationalAddressShortCode
    ? `[${data.nationalAddressShortCode}] ${data.addressLine ?? ""}`.trim()
    : (data.addressLine ?? "");

  const { data: merchantId, error } = await supabase.rpc("create_merchant_store", {
    p_business_name: data.businessName,
    p_business_name_ar: data.businessNameAr ?? "",
    p_phone: data.phone,
    p_city: data.city,
    p_address_line: addressLine,
    p_lat: data.lat,
    p_lng: data.lng,
    p_service_radius_km: data.serviceRadiusKm,
    p_delivery_fee_sar: data.deliveryFeeSar,
    p_min_order_sar: data.minOrderSar,
    p_free_delivery_threshold_sar: data.freeDeliveryThresholdSar,
    p_category_id: data.categoryId,
  } as never);

  if (error) {
    console.error("[merchant-onboarding] create_merchant_store:", error.message);
    const code = error.message?.includes("merchant_already_exists")
      ? "merchant_already_exists"
      : error.message?.includes("invalid_role")
        ? "invalid_role"
        : error.message?.includes("not_authenticated")
          ? "not_authenticated"
          : error.message?.includes("user_not_found")
            ? "user_not_found"
            : error.message?.includes("invalid_")
              ? error.message.match(/invalid_\w+/)?.[0] ?? ""
              : "";
    if (code) {
      return { error: mapRpcError(code, locale) };
    }
    if (error.code === "PGRST202") {
      return {
        error:
          locale === "ar"
            ? "إعداد قاعدة البيانات غير مكتمل. تواصل مع الدعم."
            : "Database setup is incomplete. Please contact support.",
      };
    }
    return {
      error:
        locale === "ar" ? "تعذر إنشاء المتجر." : "Could not create store.",
    };
  }

  if (!merchantId) {
    return {
      error:
        locale === "ar" ? "تعذر إنشاء المتجر." : "Could not create store.",
    };
  }

  const id = merchantId as string;

  const admin = createAdminClient();
  const { error: shopTypesError } = await admin.from("merchant_shop_types").insert(
    data.shopTypeIds.map((shopTypeId) => ({
      merchant_id: id,
      shop_type_id: shopTypeId,
    })) as never
  );
  if (shopTypesError) {
    console.error("[merchant-onboarding] merchant_shop_types:", shopTypesError.message);
    return {
      error:
        locale === "ar"
          ? "تعذر حفظ نوع المتجر."
          : "Could not save shop types.",
    };
  }

  const uploaded = await uploadMerchantDocuments({
    merchantId: id,
    ownerIdFile: ownerIdCheck.file,
    addressProofFile: addressProofCheck.file,
    commercialRegFile: commercialRegCheck.file,
    municipalLicenseFile: municipalLicenseCheck.file,
    shopOutsidePhotoFile: shopOutsidePhotoCheck.file,
    brandLogoFile: brandLogoCheck.file,
    ownerIdType: data.ownerIdType,
    shopRegistrationType: data.shopRegistrationType,
    commercialRegistrationNumber: data.commercialRegistrationNumber,
    locale,
  });
  if (uploaded.error) return { error: uploaded.error };

  revalidatePath(`/${locale}`, "layout");
  revalidatePath(`/${locale}/merchant`, "layout");
  redirect(`/${locale}/merchant/onboarding`);
}

export async function resubmitMerchantDocumentsAction(
  locale: string,
  formData: FormData
): Promise<{ error?: string } | void> {
  const session = await getSessionUser();
  if (!session || session.role !== "merchant") {
    return {
      error: locale === "ar" ? "يجب تسجيل الدخول." : "You must be signed in.",
    };
  }

  const ownerIdType = parseOwnerIdType(formData.get("ownerIdType"));
  const shopRegistrationType =
    parseShopRegistrationType(formData.get("shopRegistrationType")) ??
    "commercial_registration";

  if (!ownerIdType) {
    return {
      error:
        locale === "ar"
          ? "اختر نوع هوية المالك (مواطن أو مقيم)."
          : "Select owner ID type (Saudi citizen or resident).",
    };
  }

  const ownerIdCheck = validateMerchantDocument(
    formData.get("ownerIdDocument") as File | null,
    locale,
    ownerIdType === "civil_id"
      ? "Saudi National ID"
      : "Iqama / Resident ID",
    ownerIdType === "civil_id" ? "الهوية الوطنية" : "الإقامة / هوية مقيم"
  );
  if (ownerIdCheck.error || !ownerIdCheck.file) {
    return { error: ownerIdCheck.error };
  }

  const addressProofCheck = validateMerchantDocument(
    formData.get("addressProofDocument") as File | null,
    locale,
    "proof of address (National Address)",
    "إثبات العنوان (العنوان الوطني)"
  );
  if (addressProofCheck.error || !addressProofCheck.file) {
    return { error: addressProofCheck.error };
  }

  const commercialRegCheck = validateMerchantDocument(
    formData.get("commercialRegistrationDocument") as File | null,
    locale,
    "Shop Commercial Registration",
    "شهادة السجل التجاري"
  );
  if (commercialRegCheck.error || !commercialRegCheck.file) {
    return { error: commercialRegCheck.error };
  }

  const municipalLicenseCheck = validateMerchantDocument(
    formData.get("municipalLicenseDocument") as File | null,
    locale,
    "Municipal (Balady) License",
    "رخصة بلدية"
  );
  if (municipalLicenseCheck.error || !municipalLicenseCheck.file) {
    return { error: municipalLicenseCheck.error };
  }

  const shopOutsidePhotoCheck = validateMerchantImage(
    formData.get("shopOutsidePhoto") as File | null,
    locale,
    "shop outside photo",
    "صورة خارجية للمتجر"
  );
  if (shopOutsidePhotoCheck.error || !shopOutsidePhotoCheck.file) {
    return { error: shopOutsidePhotoCheck.error };
  }

  const brandLogoCheck = validateMerchantImage(
    formData.get("brandLogo") as File | null,
    locale,
    "brand logo / profile picture",
    "شعار العلامة / صورة الملف التجاري"
  );
  if (brandLogoCheck.error || !brandLogoCheck.file) {
    return { error: brandLogoCheck.error };
  }

  const admin = createAdminClient();
  const { data: merchant, error: lookupError } = await admin
    .from("merchants")
    .select("id, status")
    .eq("owner_user_id", session.id)
    .maybeSingle();

  const row = merchant as { id: string; status: string } | null;
  if (lookupError || !row) {
    return {
      error:
        locale === "ar" ? "لم يتم العثور على المتجر." : "Store not found.",
    };
  }
  if (row.status !== "rejected") {
    return {
      error:
        locale === "ar"
          ? "يمكن إعادة رفع المستندات بعد الرفض فقط."
          : "Documents can be re-uploaded only after a rejection.",
    };
  }

  const uploaded = await uploadMerchantDocuments({
    merchantId: row.id,
    ownerIdFile: ownerIdCheck.file,
    addressProofFile: addressProofCheck.file,
    commercialRegFile: commercialRegCheck.file,
    municipalLicenseFile: municipalLicenseCheck.file,
    shopOutsidePhotoFile: shopOutsidePhotoCheck.file,
    brandLogoFile: brandLogoCheck.file,
    ownerIdType,
    shopRegistrationType,
    locale,
    setPending: true,
  });
  if (uploaded.error) return { error: uploaded.error };

  revalidatePath(`/${locale}/merchant`, "layout");
  revalidatePath(`/${locale}/merchant/onboarding`);
  revalidatePath(`/${locale}/admin/merchants`);
  redirect(`/${locale}/merchant/onboarding?resubmitted=1`);
}

async function uploadMerchantDocuments({
  merchantId,
  ownerIdFile,
  addressProofFile,
  commercialRegFile,
  municipalLicenseFile,
  shopOutsidePhotoFile,
  brandLogoFile,
  ownerIdType,
  shopRegistrationType,
  commercialRegistrationNumber,
  locale,
  setPending = false,
}: {
  merchantId: string;
  ownerIdFile: File;
  addressProofFile: File;
  commercialRegFile: File;
  municipalLicenseFile: File;
  shopOutsidePhotoFile: File;
  brandLogoFile: File;
  ownerIdType: string;
  shopRegistrationType: string;
  commercialRegistrationNumber?: string;
  locale: string;
  setPending?: boolean;
}): Promise<{ error?: string }> {
  const admin = createAdminClient();
  const ts = Date.now();
  const ownerIdPath = `${merchantId}/owner-id-${ts}.${fileExtension(ownerIdFile)}`;
  const addressProofPath = `${merchantId}/address-proof-${ts}.${fileExtension(addressProofFile)}`;
  const commercialRegPath = `${merchantId}/commercial-registration-${ts}.${fileExtension(commercialRegFile)}`;
  const municipalLicensePath = `${merchantId}/municipal-license-${ts}.${fileExtension(municipalLicenseFile)}`;
  const shopOutsidePhotoPath = `${merchantId}/shop-outside-${ts}.${fileExtension(shopOutsidePhotoFile)}`;
  const brandLogoPath = `${merchantId}/brand-logo-${ts}.${fileExtension(brandLogoFile)}`;
  const uploadedPaths: string[] = [];

  async function uploadOne(
    path: string,
    file: File,
    errorEn: string,
    errorAr: string
  ): Promise<{ error?: string }> {
    const { error } = await admin.storage
      .from("merchant-documents")
      .upload(path, file, { upsert: false, contentType: file.type });
    if (error) {
      if (uploadedPaths.length) {
        await admin.storage.from("merchant-documents").remove(uploadedPaths);
      }
      console.error("[merchant-onboarding] upload:", error.message);
      return { error: locale === "ar" ? errorAr : errorEn };
    }
    uploadedPaths.push(path);
    return {};
  }

  const steps = [
    uploadOne(
      ownerIdPath,
      ownerIdFile,
      "Could not upload owner ID.",
      "تعذر رفع هوية المالك."
    ),
    uploadOne(
      addressProofPath,
      addressProofFile,
      "Could not upload proof of address.",
      "تعذر رفع إثبات العنوان."
    ),
    uploadOne(
      commercialRegPath,
      commercialRegFile,
      "Could not upload Commercial Registration.",
      "تعذر رفع شهادة السجل التجاري."
    ),
    uploadOne(
      municipalLicensePath,
      municipalLicenseFile,
      "Could not upload Municipal (Balady) License.",
      "تعذر رفع الرخصة البلدية."
    ),
    uploadOne(
      shopOutsidePhotoPath,
      shopOutsidePhotoFile,
      "Could not upload shop outside photo.",
      "تعذر رفع صورة خارجية للمتجر."
    ),
    uploadOne(
      brandLogoPath,
      brandLogoFile,
      "Could not upload brand logo.",
      "تعذر رفع شعار العلامة."
    ),
  ];

  for (const step of steps) {
    const result = await step;
    if (result.error) return result;
  }

  const updatePayload: Record<string, unknown> = {
    national_id_url: ownerIdPath,
    address_proof_url: addressProofPath,
    shop_registration_url: commercialRegPath,
    municipal_license_url: municipalLicensePath,
    shop_outside_photo_url: shopOutsidePhotoPath,
    logo_url: brandLogoPath,
    owner_id_type: ownerIdType,
    shop_registration_type: shopRegistrationType,
  };
  if (commercialRegistrationNumber) {
    updatePayload.commercial_registration_number = commercialRegistrationNumber;
  }
  if (setPending) {
    updatePayload.status = "pending";
    updatePayload.admin_note = null;
  }

  const { error: docUpdateError } = await admin
    .from("merchants")
    .update(updatePayload as never)
    .eq("id", merchantId);

  if (docUpdateError) {
    await admin.storage.from("merchant-documents").remove(uploadedPaths);
    console.error("[merchant-onboarding] document metadata:", docUpdateError.message);
    return {
      error:
        locale === "ar"
          ? "تعذر حفظ مستندات التسجيل."
          : "Could not save registration documents.",
    };
  }

  return {};
}
