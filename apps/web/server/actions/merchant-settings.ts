"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionUser } from "@/lib/auth/get-session";
import { errorMessage } from "@/lib/errors/messages";
import { merchantStoreSettingsUpdateSchema } from "@/lib/validations/merchant-store-settings";

const ALLOWED_RADIUS = [5, 10, 15, 20] as const;

async function getOwnedMerchantId(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("merchants")
    .select("id")
    .eq("owner_user_id", userId)
    .maybeSingle();
  return (data as { id: string } | null)?.id ?? null;
}

export async function updateMerchantRadiusAction(
  locale: string,
  radiusKm: number
): Promise<{ error?: string }> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "merchant") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  if (!ALLOWED_RADIUS.includes(radiusKm as (typeof ALLOWED_RADIUS)[number])) {
    return {
      error:
        locale === "ar"
          ? "نطاق الخدمة غير صالح."
          : "Invalid service radius.",
    };
  }

  const merchantId = await getOwnedMerchantId(session.id);
  if (!merchantId) {
    return {
      error:
        locale === "ar"
          ? "لا يوجد متجر مرتبط بحسابك."
          : "No store linked to your account.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("merchants")
    .update({ service_radius_km: radiusKm } as never)
    .eq("id", merchantId);

  if (error) {
    return {
      error:
        locale === "ar"
          ? "تعذر تحديث نطاق الخدمة."
          : "Could not update service radius.",
    };
  }

  revalidatePath(`/${locale}/merchant/radius`);
  revalidatePath(`/${locale}/merchant`);
  return {};
}

export async function updateMerchantDeliverySettingsAction(
  locale: string,
  input: {
    deliveryFeeSar: number;
    minOrderSar: number;
    freeDeliveryThresholdSar: number;
    avgDeliveryMinutes: number;
  }
): Promise<{ error?: string }> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "merchant") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const { deliveryFeeSar, minOrderSar, freeDeliveryThresholdSar, avgDeliveryMinutes } =
    input;

  if (
    [deliveryFeeSar, minOrderSar, freeDeliveryThresholdSar].some(
      (v) => !Number.isFinite(v) || v < 0
    ) ||
    !Number.isFinite(avgDeliveryMinutes) ||
    avgDeliveryMinutes < 1
  ) {
    return {
      error:
        locale === "ar" ? "القيم غير صالحة." : "Invalid values.",
    };
  }

  const merchantId = await getOwnedMerchantId(session.id);
  if (!merchantId) {
    return {
      error:
        locale === "ar"
          ? "لا يوجد متجر مرتبط بحسابك."
          : "No store linked to your account.",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("merchants")
    .update({
      delivery_fee_sar: deliveryFeeSar,
      min_order_sar: minOrderSar,
      free_delivery_threshold_sar: freeDeliveryThresholdSar,
      avg_delivery_minutes: Math.round(avgDeliveryMinutes),
    } as never)
    .eq("id", merchantId);

  if (error) {
    return {
      error:
        locale === "ar"
          ? "تعذر تحديث إعدادات التوصيل."
          : "Could not update delivery settings.",
    };
  }

  revalidatePath(`/${locale}/merchant/delivery-settings`);
  revalidatePath(`/${locale}/merchant/store-settings`);
  return {};
}

export async function updateMerchantStoreSettingsAction(
  locale: string,
  formData: FormData
): Promise<{ error?: string; success?: string }> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "merchant") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const merchantId = await getOwnedMerchantId(session.id);
  if (!merchantId) {
    return {
      error:
        locale === "ar"
          ? "لا يوجد متجر مرتبط بحسابك."
          : "No store linked to your account.",
    };
  }

  const categoryIds = formData
    .getAll("categoryIds")
    .map((value) => (typeof value === "string" ? value : ""))
    .filter(Boolean);

  const parsed = merchantStoreSettingsUpdateSchema.safeParse({
    ownerName: formData.get("ownerName"),
    businessName: formData.get("businessName"),
    businessNameAr: formData.get("businessNameAr") || undefined,
    phone: formData.get("phone"),
    email: formData.get("email") || undefined,
    commercialRegistrationNumber:
      formData.get("commercialRegistrationNumber") || undefined,
    city: formData.get("city"),
    addressLine: formData.get("addressLine") || undefined,
    lat: Number(formData.get("lat")),
    lng: Number(formData.get("lng")),
    serviceRadiusKm: formData.get("serviceRadiusKm"),
    deliveryFeeSar: formData.get("deliveryFeeSar"),
    minOrderSar: formData.get("minOrderSar"),
    freeDeliveryThresholdSar: formData.get("freeDeliveryThresholdSar"),
    avgDeliveryMinutes: formData.get("avgDeliveryMinutes"),
    categoryIds,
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
  const admin = createAdminClient();

  // merchants.location is a PostGIS `geography` column — PostgREST can't
  // parse a raw {type,coordinates} JSON object into it (it tries to read
  // the object as WKT text and fails with "invalid geometry"), so every
  // save from this form was silently failing before this fix. Build the
  // geography value the same way onboarding's create_merchant_store RPC
  // does, then update with that value instead of the raw JSON object.
  const { data: locationPoint, error: locationError } = await supabase.rpc(
    "make_geography_point",
    { lat: data.lat, lng: data.lng } as never
  );

  if (locationError) {
    console.error("[merchant-settings] make_geography_point:", locationError.message);
    return {
      error:
        locale === "ar"
          ? "تعذر تحديث موقع المتجر."
          : "Could not update store location.",
    };
  }

  const { error: merchantError } = await supabase
    .from("merchants")
    .update({
      business_name: data.businessName,
      business_name_ar: data.businessNameAr ?? null,
      phone: data.phone,
      email: data.email ?? null,
      city: data.city,
      address_line: data.addressLine ?? null,
      commercial_registration_number: data.commercialRegistrationNumber ?? null,
      service_radius_km: data.serviceRadiusKm,
      delivery_fee_sar: data.deliveryFeeSar,
      min_order_sar: data.minOrderSar,
      free_delivery_threshold_sar: data.freeDeliveryThresholdSar,
      avg_delivery_minutes: Math.round(data.avgDeliveryMinutes),
      category_id: data.categoryIds[0] ?? null,
      location: locationPoint,
    } as never)
    .eq("id", merchantId);

  if (merchantError) {
    console.error("[merchant-settings] store update:", merchantError.message);
    return {
      error:
        locale === "ar"
          ? "تعذر حفظ إعدادات المتجر."
          : "Could not save store settings.",
    };
  }

  const { error: userError } = await supabase
    .from("users")
    .update({
      full_name: data.ownerName,
      phone: data.phone,
      email: data.email ?? null,
    } as never)
    .eq("id", session.id);

  if (userError) {
    console.error("[merchant-settings] owner profile:", userError.message);
    return {
      error:
        locale === "ar"
          ? "تعذر تحديث ملف المالك."
          : "Could not update owner profile.",
    };
  }

  if (data.email) {
    const { error: authError } = await admin.auth.admin.updateUserById(session.id, {
      email: data.email,
      email_confirm: true,
      user_metadata: { full_name: data.ownerName, phone: data.phone },
    });
    if (authError) {
      console.error("[merchant-settings] auth email:", authError.message);
    }
  } else {
    await admin.auth.admin.updateUserById(session.id, {
      user_metadata: { full_name: data.ownerName, phone: data.phone },
    });
  }

  const { error: deleteCategoriesError } = await admin
    .from("merchant_categories")
    .delete()
    .eq("merchant_id", merchantId);

  if (deleteCategoriesError) {
    console.error(
      "[merchant-settings] categories delete:",
      deleteCategoriesError.message
    );
    return {
      error:
        locale === "ar"
          ? "تعذر تحديث فئات المتجر."
          : "Could not update store categories.",
    };
  }

  if (data.categoryIds.length > 0) {
    const { error: insertCategoriesError } = await admin
      .from("merchant_categories")
      .insert(
        data.categoryIds.map((categoryId) => ({
          merchant_id: merchantId,
          category_id: categoryId,
        })) as never
      );

    if (insertCategoriesError) {
      console.error(
        "[merchant-settings] categories insert:",
        insertCategoriesError.message
      );
      return {
        error:
          locale === "ar"
            ? "تعذر تحديث فئات المتجر."
            : "Could not update store categories.",
      };
    }
  }

  revalidatePath(`/${locale}/merchant/store-settings`);
  revalidatePath(`/${locale}/merchant`);
  revalidatePath(`/${locale}/merchant/delivery-settings`);
  revalidatePath(`/${locale}/merchant/radius`);

  return {
    success:
      locale === "ar" ? "تم حفظ إعدادات المتجر." : "Store settings saved.",
  };
}
