import { resolveActiveDeliveryFromRequest } from "./browse-location";
import { getCategorySlugMap } from "./categories";
import { getMerchantById, queryNearbyMerchants } from "./merchants";
import { getMerchantProducts } from "./products";
import type { MerchantProductRow } from "./products";
import {
  resolveStoreCategoryTiles,
  type StoreCategoryTile,
} from "@/lib/store-category-assets";
import { storeOrderingDisabled } from "@/lib/location/active-delivery";
import { createClient } from "@/lib/supabase/server";

export type StoreBrowseContext = {
  merchant: NonNullable<Awaited<ReturnType<typeof getMerchantById>>>;
  name: string;
  storeType: string | null;
  distanceKm: number | null;
  withinRadius: boolean | null;
  isOpen: boolean;
  orderingDisabled: boolean;
  isPreview: boolean;
  selector: string | null;
  products: MerchantProductRow[];
  categorySlugById: Record<string, string>;
  categoryTiles: StoreCategoryTile[];
  popularProducts: MerchantProductRow[];
  deliveryFee: number;
  minOrder: number;
  freeThreshold: number;
};

export async function getStoreBrowseContext(
  merchantId: string,
  locale: string,
  addressId?: string | null
): Promise<StoreBrowseContext | null> {
  // These reads share no dependencies on each other (each needs only
  // merchantId/locale/addressId, all available up front) — run them
  // concurrently instead of as a waterfall of sequential round-trips.
  // resolveActiveDeliveryFromRequest and createClient were previously
  // awaited one at a time after this batch despite depending on nothing
  // it produces — folded in here to remove that extra round-trip from
  // every single store-detail page load.
  const [merchant, products, categorySlugById, delivery, supabase] =
    await Promise.all([
      getMerchantById(merchantId),
      getMerchantProducts(merchantId, locale),
      getCategorySlugMap(),
      resolveActiveDeliveryFromRequest(addressId),
      createClient(),
    ]);
  if (!merchant) return null;

  const ar = locale === "ar";
  const name =
    ar && merchant.business_name_ar
      ? merchant.business_name_ar
      : merchant.business_name;
  const storeType = merchant.category
    ? ar
      ? merchant.category.name_ar
      : merchant.category.name_en
    : null;

  let distanceKm: number | null = null;
  let withinRadius: boolean | null = null;
  let isOpen: boolean;

  if (!delivery.isPreview) {
    const [nearby, radiusRes, openRes] = await Promise.all([
      queryNearbyMerchants(delivery.lat, delivery.lng),
      supabase.rpc("is_within_merchant_radius", {
        p_merchant_id: merchantId,
        p_lat: delivery.lat,
        p_lng: delivery.lng,
      } as never),
      supabase.rpc("is_merchant_open", {
        p_merchant_id: merchantId,
      } as never),
    ]);
    const found = nearby.error
      ? undefined
      : nearby.merchants.find((s) => s.id === merchantId);
    distanceKm = found ? Number(found.distance_km) : null;
    withinRadius = radiusRes.error ? null : Boolean(radiusRes.data);
    isOpen = Boolean(openRes.data);
  } else {
    const { data: openData } = await supabase.rpc("is_merchant_open", {
      p_merchant_id: merchantId,
    } as never);
    isOpen = Boolean(openData);
  }

  const slugMap = new Map(Object.entries(categorySlugById));
  const categoryTiles = resolveStoreCategoryTiles(products, slugMap);

  const popularProducts = products
    .filter((p) => p.is_available && p.stock_qty > 0)
    .sort((a, b) => Number(b.discount_percent ?? 0) - Number(a.discount_percent ?? 0))
    .slice(0, 8);

  const deliveryFee = Number(merchant.delivery_fee_sar);
  const minOrder = Number(merchant.min_order_sar);
  const freeThreshold = Number(merchant.free_delivery_threshold_sar ?? 0);

  return {
    merchant,
    name,
    storeType,
    distanceKm,
    withinRadius,
    isOpen,
    orderingDisabled: storeOrderingDisabled({
      isPreview: delivery.isPreview,
      withinRadius,
    }),
    isPreview: delivery.isPreview,
    selector: delivery.selector,
    products,
    categorySlugById,
    categoryTiles,
    popularProducts,
    deliveryFee,
    minOrder,
    freeThreshold,
  };
}
