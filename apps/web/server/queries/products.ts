import { limitProductGallery, MAX_PRODUCT_GALLERY_IMAGES } from "@/lib/products/gallery";
import { collectProductSizeOptions } from "@/lib/products/size-options";
import { createClient } from "@/lib/supabase/server";
import {
  productMatchesSearchQuery,
  productSearchRank,
  searchTokens,
} from "@/lib/search/match";
import { getNearbyMerchants, type NearbyMerchant } from "./merchants";
import { getCategorySlugMap } from "./categories";
import {
  productMatchesStoreTile,
  type StoreCategoryTileId,
} from "@/lib/store-category-assets";

export type MerchantProductRow = {
  id: string;
  merchant_id: string;
  name_ar: string;
  name_en: string;
  display_name: string;
  description: string | null;
  description_ar: string | null;
  description_en: string | null;
  image_urls: string[];
  price_sar: number;
  discount_percent: number;
  stock_qty: number;
  is_available: boolean;
  image_url: string | null;
  unit: string;
  product_master_id: string | null;
  category_id: string | null;
  category_name: string | null;
  merchant_name: string;
  sku: string | null;
};

export type PopularProductRow = MerchantProductRow & {
  delivery_fee_sar: number;
  min_order_sar: number;
  free_delivery_threshold_sar: number;
};

export type SearchProductRow = PopularProductRow & {
  is_open: boolean;
  distance_km: number;
  avg_delivery_minutes: number;
};

export type SearchNearbyProductsResult =
  | { ok: true; products: SearchProductRow[] }
  | { ok: false };

type ProductMasterJoin = {
  name_ar: string | null;
  name_en: string | null;
  description_ar: string | null;
  description_en: string | null;
  image_url: string | null;
  category_id: string | null;
  sku: string | null;
  categories: { name_ar: string; name_en: string } | null;
} | null;

type MerchantJoin = {
  business_name: string;
  business_name_ar: string | null;
} | null;

type RawMerchantProduct = {
  id: string;
  merchant_id: string;
  name_ar: string | null;
  name_en: string | null;
  description: string | null;
  price_sar: number | string;
  discount_percent: number | string | null;
  stock_qty: number | null;
  is_available: boolean | null;
  image_url: string | null;
  unit: string | null;
  product_master_id: string | null;
  product_master: ProductMasterJoin;
  merchants: MerchantJoin;
};

const PRODUCT_SELECT = `
  id,
  merchant_id,
  name_ar,
  name_en,
  description,
  price_sar,
  discount_percent,
  stock_qty,
  is_available,
  image_url,
  unit,
  product_master_id,
  product_master (
    name_ar,
    name_en,
    description_ar,
    description_en,
    image_url,
    category_id,
    sku,
    categories (
      name_ar,
      name_en
    )
  ),
  merchants (
    business_name,
    business_name_ar
  )
`;

function isSellable(row: { is_available: boolean | null; stock_qty: number | null }) {
  const available = row.is_available !== false;
  const stock = row.stock_qty ?? 0;
  return available && stock > 0;
}

function mapProductRow(raw: RawMerchantProduct, locale: string): MerchantProductRow {
  const ar = locale === "ar";
  const pm = raw.product_master;
  const merchant = raw.merchants;

  const name_en = raw.name_en?.trim() || pm?.name_en?.trim() || "";
  const name_ar = raw.name_ar?.trim() || pm?.name_ar?.trim() || "";
  const display_name = ar ? name_ar || name_en : name_en || name_ar;
  const merchant_name =
    ar && merchant?.business_name_ar
      ? merchant.business_name_ar
      : merchant?.business_name ?? "";

  const category = pm?.categories;
  const category_name = category
    ? ar
      ? category.name_ar
      : category.name_en
    : null;

  const primaryImage = raw.image_url ?? pm?.image_url ?? null;
  const description_ar = pm?.description_ar?.trim() || raw.description?.trim() || null;
  const description_en = pm?.description_en?.trim() || raw.description?.trim() || null;

  return {
    id: raw.id,
    merchant_id: raw.merchant_id,
    name_ar,
    name_en,
    display_name,
    description: ar ? description_ar : description_en,
    description_ar,
    description_en,
    image_urls: primaryImage ? [primaryImage] : [],
    price_sar: Number(raw.price_sar),
    discount_percent: Number(raw.discount_percent ?? 0),
    stock_qty: raw.stock_qty ?? 0,
    is_available: raw.is_available !== false,
    image_url: primaryImage,
    unit: raw.unit?.trim() || "item",
    product_master_id: raw.product_master_id,
    category_id: pm?.category_id ?? null,
    category_name,
    merchant_name,
    sku: pm?.sku?.trim() || null,
  };
}

export async function getProductMasterImages(
  productMasterId: string | null | undefined
): Promise<string[]> {
  if (!productMasterId) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("product_master_images")
    .select("image_url, sort_order")
    .eq("product_master_id", productMasterId)
    .order("sort_order")
    .limit(MAX_PRODUCT_GALLERY_IMAGES);
  if (error || !data) return [];
  return limitProductGallery(
    (data as Array<{ image_url: string | null }>).map((row) => row.image_url)
  );
}

export async function getMerchantProductSizeOptions(
  merchantId: string,
  product: MerchantProductRow,
  locale: string
): Promise<MerchantProductRow[]> {
  const catalog = await getMerchantProducts(merchantId, locale);
  return collectProductSizeOptions(product, catalog);
}

export async function getMerchantProductById(
  merchantId: string,
  productId: string,
  locale: string
): Promise<MerchantProductRow | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("merchant_products")
    .select(PRODUCT_SELECT)
    .eq("merchant_id", merchantId)
    .eq("id", productId)
    .maybeSingle();

  if (error || !data) return null;
  const product = mapProductRow(data as RawMerchantProduct, locale);
  const gallery = await getProductMasterImages(product.product_master_id);
  const image_urls = limitProductGallery([product.image_url, ...gallery]);
  return {
    ...product,
    image_urls,
    image_url: image_urls[0] ?? product.image_url,
  };
}

export async function getMerchantProducts(merchantId: string, locale: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("merchant_products")
    .select(PRODUCT_SELECT)
    .eq("merchant_id", merchantId)
    .order("name_en");

  if (error || !data) return [];
  return (data as RawMerchantProduct[]).map((row) => mapProductRow(row, locale));
}

async function getSellableProductsNearCustomer(
  lat: number,
  lng: number,
  locale: string,
  nearbyMerchants?: NearbyMerchant[],
  fetchLimit = 48
): Promise<PopularProductRow[]> {
  const nearby = nearbyMerchants ?? (await getNearbyMerchants(lat, lng));
  if (!nearby.length) return [];

  const merchantIds = nearby.map((m) => m.id);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("merchant_products")
    .select(PRODUCT_SELECT)
    .in("merchant_id", merchantIds)
    .eq("is_available", true)
    .gt("stock_qty", 0)
    .order("name_en")
    .limit(fetchLimit);

  if (error || !data) return [];

  const merchantMeta = new Map(
    nearby.map((m) => [
      m.id,
      {
        delivery_fee_sar: Number(m.delivery_fee_sar),
        min_order_sar: Number(m.min_order_sar),
        free_delivery_threshold_sar: Number(m.free_delivery_threshold_sar),
      },
    ])
  );

  const products: PopularProductRow[] = [];
  for (const raw of data as RawMerchantProduct[]) {
    if (!isSellable(raw)) continue;
    const meta = merchantMeta.get(raw.merchant_id);
    if (!meta) continue;
    products.push({
      ...mapProductRow(raw, locale),
      delivery_fee_sar: meta.delivery_fee_sar,
      min_order_sar: meta.min_order_sar,
      free_delivery_threshold_sar: meta.free_delivery_threshold_sar,
    });
  }

  return products;
}

export async function getPopularProductsNearCustomer(
  lat: number,
  lng: number,
  locale: string,
  limit = 10,
  nearbyMerchants?: NearbyMerchant[]
): Promise<PopularProductRow[]> {
  const products = await getSellableProductsNearCustomer(
    lat,
    lng,
    locale,
    nearbyMerchants,
    Math.max(limit * 4, 24)
  );
  return products.slice(0, limit);
}

/**
 * Products across every nearby baqala matching one aisle tile (e.g.
 * "dairy-eggs"). Reuses the same category-id/keyword matcher the per-store
 * aisle browse uses (`productMatchesStoreTile`) — no separate taxonomy.
 */
export async function getProductsByAisleNearCustomer(
  lat: number,
  lng: number,
  locale: string,
  tileId: StoreCategoryTileId,
  nearbyMerchants?: NearbyMerchant[],
  limit = 60
): Promise<PopularProductRow[]> {
  const [products, categorySlugById] = await Promise.all([
    getSellableProductsNearCustomer(lat, lng, locale, nearbyMerchants, 200),
    getCategorySlugMap(),
  ]);
  const slugMap = new Map(Object.entries(categorySlugById));
  return products
    .filter((product) => productMatchesStoreTile(product, tileId, slugMap))
    .slice(0, limit);
}

function escapeIlikeToken(token: string): string {
  return token.replace(/[%_,]/g, " ").trim().slice(0, 40);
}

function productNameFilter(query: string): string | null {
  const parts = searchTokens(query)
    .map(escapeIlikeToken)
    .filter(Boolean)
    .flatMap((token) => [
      `name_en.ilike.%${token}%`,
      `name_ar.ilike.%${token}%`,
      `unit.ilike.%${token}%`,
    ]);
  return parts.length ? parts.join(",") : null;
}

export async function searchNearbyProducts(
  lat: number,
  lng: number,
  locale: string,
  query: string,
  limit = 24,
  nearbyMerchants?: NearbyMerchant[]
): Promise<SearchNearbyProductsResult> {
  const q = query.trim();
  if (!q) return { ok: true, products: [] };

  const nearby = nearbyMerchants ?? (await getNearbyMerchants(lat, lng));
  if (!nearby.length) return { ok: true, products: [] };

  const nameFilter = productNameFilter(q);
  if (!nameFilter) return { ok: true, products: [] };

  const merchantIds = nearby.map((merchant) => merchant.id);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("merchant_products")
    .select(PRODUCT_SELECT)
    .in("merchant_id", merchantIds)
    .eq("is_available", true)
    .gt("stock_qty", 0)
    .or(nameFilter)
    .limit(500);

  if (error) return { ok: false };

  const merchantMeta = new Map(
    nearby.map((merchant) => [
      merchant.id,
      {
        delivery_fee_sar: Number(merchant.delivery_fee_sar),
        min_order_sar: Number(merchant.min_order_sar),
        free_delivery_threshold_sar: Number(merchant.free_delivery_threshold_sar),
        is_open: merchant.is_open,
        distance_km: Number(merchant.distance_km),
        avg_delivery_minutes: Number(merchant.avg_delivery_minutes),
      },
    ])
  );

  const products: SearchProductRow[] = [];
  for (const raw of (data ?? []) as RawMerchantProduct[]) {
    if (!isSellable(raw)) continue;
    const meta = merchantMeta.get(raw.merchant_id);
    if (!meta) continue;
    const product = {
      ...mapProductRow(raw, locale),
      ...meta,
    };
    if (!productMatchesSearchQuery(product, q)) continue;
    products.push(product);
  }

  products.sort(
    (a, b) =>
      productSearchRank(a, q) - productSearchRank(b, q) ||
      a.name_en.localeCompare(b.name_en)
  );

  return { ok: true, products: products.slice(0, limit) };
}
