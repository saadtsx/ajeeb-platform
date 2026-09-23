import { cache } from "react";
import { resolveMerchantLogoUrl } from "@/lib/merchants/signed-doc-url";
import { createClient } from "@/lib/supabase/server";

export type NearbyMerchant = {
  id: string;
  business_name: string;
  business_name_ar: string | null;
  city: string;
  category_slug: string | null;
  category_slugs: string[];
  category_name_ar: string | null;
  category_name_en: string | null;
  shop_type_slugs: string[];
  service_radius_km: number;
  delivery_fee_sar: number;
  min_order_sar: number;
  free_delivery_threshold_sar: number;
  rating: number;
  avg_delivery_minutes: number;
  distance_km: number;
  logo_url: string | null;
  is_open: boolean;
};

export type NearbyMerchantsResult = {
  merchants: NearbyMerchant[];
  error: string | null;
};

function mapNearbyMerchants(
  data: Array<NearbyMerchant & { category_slugs?: string[] | null }> | null
): NearbyMerchant[] {
  if (!data) return [];
  return data.map((row) => ({
    ...row,
    category_slugs:
      row.category_slugs && row.category_slugs.length > 0
        ? row.category_slugs
        : row.category_slug
          ? [row.category_slug]
          : [],
  }));
}

export const queryNearbyMerchants = cache(async function queryNearbyMerchants(
  lat: number,
  lng: number
): Promise<NearbyMerchantsResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_nearby_merchants", {
    user_lat: lat,
    user_lng: lng,
    max_results: 50,
  } as never);

  if (error) {
    console.error("[merchants] get_nearby_merchants:", error.code, error.message);
    return { merchants: [], error: error.message };
  }

  return {
    merchants: mapNearbyMerchants(
      data as Array<NearbyMerchant & { category_slugs?: string[] | null }> | null
    ),
    error: null,
  };
});

export async function getNearbyMerchants(
  lat: number,
  lng: number
): Promise<NearbyMerchant[]> {
  const result = await queryNearbyMerchants(lat, lng);
  return result.merchants;
}

export type MerchantDetail = {
  id: string;
  business_name: string;
  business_name_ar: string | null;
  city: string;
  address_line: string | null;
  service_radius_km: number;
  delivery_fee_sar: number;
  min_order_sar: number;
  free_delivery_threshold_sar: number;
  rating: number;
  avg_delivery_minutes: number;
  logo_url: string | null;
  status: string;
  admin_note: string | null;
  is_subscription_active: boolean;
  category_id: string | null;
  phone: string;
  category: { slug: string; name_ar: string; name_en: string } | null;
};

export async function getMerchantById(merchantId: string): Promise<MerchantDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("merchants")
    .select(
      `id, business_name, business_name_ar, city, address_line, service_radius_km,
       delivery_fee_sar, min_order_sar, free_delivery_threshold_sar, rating,
       avg_delivery_minutes, logo_url, status, admin_note, is_subscription_active, category_id, phone,
       category:categories!merchants_category_id_fkey (slug, name_ar, name_en)`
    )
    .eq("id", merchantId)
    .maybeSingle();

  if (error) {
    console.error("[merchants] getMerchantById:", error.code, error.message);
    return null;
  }
  if (!data) return null;
  const row = data as MerchantDetail & { category: MerchantDetail["category"] | MerchantDetail["category"][] };
  const category = Array.isArray(row.category) ? row.category[0] ?? null : row.category;
  const logo_url = await resolveMerchantLogoUrl(row.logo_url);
  return { ...row, category, logo_url };
}

export type MerchantOwnerSummary = {
  id: string;
  business_name: string;
  status: string;
};

export const getMerchantForOwner = cache(async function getMerchantForOwner(
  userId: string
): Promise<MerchantOwnerSummary | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("merchants")
    .select("id, business_name, status")
    .eq("owner_user_id", userId)
    .maybeSingle();
  return data as MerchantOwnerSummary | null;
});

export type MerchantApplication = {
  id: string;
  business_name: string;
  status: string;
  admin_note: string | null;
};

export const getMerchantApplication = cache(async function getMerchantApplication(
  merchantId: string
): Promise<MerchantApplication | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("merchants")
    .select("id, business_name, status, admin_note")
    .eq("id", merchantId)
    .maybeSingle();

  if (error) {
    console.error("[merchants] getMerchantApplication:", error.message);
    return null;
  }

  return data as MerchantApplication | null;
});
