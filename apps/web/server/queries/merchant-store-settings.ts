import { createClient } from "@/lib/supabase/server";
import { signedMerchantDocUrl } from "@/lib/merchants/signed-doc-url";

export type MerchantStoreSettings = {
  merchantId: string;
  ownerName: string;
  businessName: string;
  businessNameAr: string | null;
  phone: string;
  phoneLocal: string;
  email: string | null;
  commercialRegistrationNumber: string | null;
  city: string;
  addressLine: string | null;
  categoryIds: string[];
  lat: number;
  lng: number;
  serviceRadiusKm: number;
  deliveryFeeSar: number;
  minOrderSar: number;
  freeDeliveryThresholdSar: number;
  avgDeliveryMinutes: number;
  ownerIdType: string | null;
  shopRegistrationType: string | null;
  documents: {
    ownerIdUrl: string | null;
    addressProofUrl: string | null;
    commercialRegistrationUrl: string | null;
    municipalLicenseUrl: string | null;
    shopOutsidePhotoUrl: string | null;
    brandLogoUrl: string | null;
  };
};

function phoneToLocal(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("966") && digits.length >= 12) return digits.slice(3);
  if (digits.startsWith("05") && digits.length >= 10) return digits.slice(1);
  if (/^5\d{8}$/.test(digits)) return digits;
  return digits;
}

export async function getMerchantStoreSettingsForOwner(
  userId: string
): Promise<MerchantStoreSettings | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("merchants")
    .select(
      `id, business_name, business_name_ar, phone, email, city, address_line,
       commercial_registration_number, service_radius_km, delivery_fee_sar,
       min_order_sar, free_delivery_threshold_sar, avg_delivery_minutes,
       owner_id_type, shop_registration_type,
       national_id_url, address_proof_url, shop_registration_url,
       municipal_license_url, shop_outside_photo_url, logo_url,
       users:owner_user_id(full_name, email, phone),
       merchant_categories(category_id)`
    )
    .eq("owner_user_id", userId)
    .maybeSingle();

  if (error || !data) {
    if (error) {
      console.error("[merchant-store-settings] load:", error.message);
    }
    return null;
  }

  const row = data as Record<string, unknown>;
  const owner = row.users as {
    full_name?: string | null;
    email?: string | null;
    phone?: string | null;
  } | null;
  const categoryRows = (row.merchant_categories ?? []) as Array<{
    category_id: string;
  }>;
  const categoryIds = categoryRows.map((c) => c.category_id);

  const { data: coords } = await supabase.rpc("get_merchant_coordinates", {
    p_merchant_id: row.id as string,
  } as never);
  const coord = (coords as { lat: number; lng: number }[] | null)?.[0] ?? {
    lat: 24.7136,
    lng: 46.6753,
  };

  const phone =
    (row.phone as string)?.replace(/\s/g, "") ||
    (owner?.phone as string | undefined)?.replace(/\s/g, "") ||
    "";

  const [
    ownerIdUrl,
    addressProofUrl,
    commercialRegistrationUrl,
    municipalLicenseUrl,
    shopOutsidePhotoUrl,
    brandLogoUrl,
  ] = await Promise.all([
    signedMerchantDocUrl(row.national_id_url as string | null),
    signedMerchantDocUrl(row.address_proof_url as string | null),
    signedMerchantDocUrl(row.shop_registration_url as string | null),
    signedMerchantDocUrl(row.municipal_license_url as string | null),
    signedMerchantDocUrl(row.shop_outside_photo_url as string | null),
    signedMerchantDocUrl(row.logo_url as string | null),
  ]);

  return {
    merchantId: row.id as string,
    ownerName: owner?.full_name?.trim() || "",
    businessName: row.business_name as string,
    businessNameAr: (row.business_name_ar as string | null) ?? null,
    phone,
    phoneLocal: phoneToLocal(phone),
    email: (row.email as string | null) ?? owner?.email ?? null,
    commercialRegistrationNumber:
      (row.commercial_registration_number as string | null) ?? null,
    city: row.city as string,
    addressLine: (row.address_line as string | null) ?? null,
    categoryIds,
    lat: Number(coord.lat),
    lng: Number(coord.lng),
    serviceRadiusKm: Number(row.service_radius_km),
    deliveryFeeSar: Number(row.delivery_fee_sar),
    minOrderSar: Number(row.min_order_sar),
    freeDeliveryThresholdSar: Number(row.free_delivery_threshold_sar),
    avgDeliveryMinutes: Number(row.avg_delivery_minutes),
    ownerIdType: (row.owner_id_type as string | null) ?? null,
    shopRegistrationType: (row.shop_registration_type as string | null) ?? null,
    documents: {
      ownerIdUrl,
      addressProofUrl,
      commercialRegistrationUrl,
      municipalLicenseUrl,
      shopOutsidePhotoUrl,
      brandLogoUrl,
    },
  };
}
