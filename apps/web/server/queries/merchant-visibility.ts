import { createClient } from "@/lib/supabase/server";
import {
  evaluateCustomerVisibilityReadiness,
  type CustomerVisibilityInput,
  type CustomerVisibilityReadiness,
} from "@/lib/merchants/customer-visibility-readiness";

export type MerchantVisibilitySeed = {
  id: string;
  status: string;
  isSubscriptionActive: boolean;
  serviceRadiusKm: number;
  hasCategory: boolean;
};

function parseCoordinateRow(data: unknown): { lat: number; lng: number } | null {
  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row !== "object") return null;
  const lat = Number((row as { lat?: unknown }).lat);
  const lng = Number((row as { lng?: unknown }).lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

export function toCustomerVisibilityInput(
  seed: MerchantVisibilitySeed,
  coords: { lat: number; lng: number } | null,
  hasAvailableCatalog: boolean
): CustomerVisibilityInput {
  return {
    status: seed.status,
    isSubscriptionActive: seed.isSubscriptionActive,
    hasAvailableCatalog,
    latitude: coords?.lat ?? null,
    longitude: coords?.lng ?? null,
    serviceRadiusKm: seed.serviceRadiusKm,
    hasCategory: seed.hasCategory,
  };
}

export async function attachCustomerVisibility<T extends MerchantVisibilitySeed>(
  merchants: T[]
): Promise<
  Array<
    T & {
      visibilityInput: CustomerVisibilityInput;
      visibility: CustomerVisibilityReadiness;
      productsCount: number;
      availableProductsCount: number;
    }
  >
> {
  if (merchants.length === 0) return [];

  const supabase = await createClient();
  const ids = merchants.map((m) => m.id);

  const [{ data: products }, coordResults] = await Promise.all([
    supabase
      .from("merchant_products")
      .select("merchant_id, is_available")
      .in("merchant_id", ids),
    Promise.all(
      ids.map(async (id) => {
        const { data } = await supabase.rpc("get_merchant_coordinates", {
          p_merchant_id: id,
        } as never);
        return [id, parseCoordinateRow(data)] as const;
      })
    ),
  ]);

  const availableCounts = new Map<string, number>();
  const totalCounts = new Map<string, number>();
  for (const row of products ?? []) {
    const p = row as { merchant_id: string; is_available: boolean };
    totalCounts.set(p.merchant_id, (totalCounts.get(p.merchant_id) ?? 0) + 1);
    if (p.is_available) {
      availableCounts.set(p.merchant_id, (availableCounts.get(p.merchant_id) ?? 0) + 1);
    }
  }

  const coordsById = new Map(coordResults);

  return merchants.map((merchant) => {
    const availableProductsCount = availableCounts.get(merchant.id) ?? 0;
    const visibilityInput = toCustomerVisibilityInput(
      merchant,
      coordsById.get(merchant.id) ?? null,
      availableProductsCount > 0
    );
    return {
      ...merchant,
      productsCount: totalCounts.get(merchant.id) ?? 0,
      availableProductsCount,
      visibilityInput,
      visibility: evaluateCustomerVisibilityReadiness(visibilityInput),
    };
  });
}

export async function getCustomerVisibilityReadinessForMerchant(
  merchantId: string
): Promise<{
  visibilityInput: CustomerVisibilityInput;
  visibility: CustomerVisibilityReadiness;
} | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("merchants")
    .select("id, status, is_subscription_active, service_radius_km, category_id")
    .eq("id", merchantId)
    .maybeSingle();

  if (error || !data) return null;

  const row = data as {
    id: string;
    status: string;
    is_subscription_active: boolean;
    service_radius_km: number;
    category_id: string | null;
  };

  const [attached] = await attachCustomerVisibility([
    {
      id: row.id,
      status: row.status,
      isSubscriptionActive: Boolean(row.is_subscription_active),
      serviceRadiusKm: Number(row.service_radius_km),
      hasCategory: row.category_id != null,
    },
  ]);

  if (!attached) return null;
  return {
    visibilityInput: attached.visibilityInput,
    visibility: attached.visibility,
  };
}
