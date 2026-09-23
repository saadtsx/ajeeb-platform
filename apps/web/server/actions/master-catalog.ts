"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth/get-session";
import { errorMessage } from "@/lib/errors/messages";
import { DEFAULT_MASTER_STOCK_QTY } from "@/lib/products/master-catalog";
import { createClient } from "@/lib/supabase/server";
import { getMerchantForOwner } from "@/server/queries/merchants";
import { getActiveCategories, type ActiveCategory } from "@/server/queries/categories";
import {
  getListedMasterIds,
  getMasterCatalogPage,
  getMasterProductsForFilter,
  type MasterCatalogPage,
  type MasterProductSeed,
} from "@/server/queries/master-catalog";

/** Rows per insert round trip. Keeps large adds responsive without timeouts. */
const INSERT_CHUNK_SIZE = 500;

type Draft = { priceSar?: number; stockQty?: number };

export type AddMasterProductsInput =
  | { mode: "ids"; ids: string[]; drafts?: Record<string, Draft> }
  | {
      mode: "filter";
      categoryIds?: string[];
      search?: string;
      excludeIds?: string[];
      drafts?: Record<string, Draft>;
    };

export async function fetchMasterCatalogPageAction(
  locale: string,
  input: { page?: number; categoryIds?: string[]; search?: string }
): Promise<{ error?: string; data?: MasterCatalogPage }> {
  const guard = await requireMerchant(locale);
  if (guard.error) return { error: guard.error };

  const data = await getMasterCatalogPage({
    merchantId: guard.merchantId,
    locale,
    page: input.page,
    categoryIds: input.categoryIds,
    search: input.search,
  });

  return { data };
}

export async function fetchMasterCatalogBootstrapAction(
  locale: string
): Promise<{
  error?: string;
  categories?: ActiveCategory[];
  data?: MasterCatalogPage;
}> {
  const guard = await requireMerchant(locale);
  if (guard.error) return { error: guard.error };

  const [categories, data] = await Promise.all([
    getActiveCategories(),
    getMasterCatalogPage({ merchantId: guard.merchantId, locale, page: 1 }),
  ]);

  return { categories, data };
}

/**
 * Copies chosen product_master rows into the merchant's own listings.
 *
 * "filter" mode resolves the matching rows on the server, so selecting
 * thousands of products costs one small request instead of shipping every id.
 * Products the merchant already lists are skipped rather than duplicated.
 */
export async function addMasterProductsToStoreAction(
  locale: string,
  input: AddMasterProductsInput
): Promise<{
  error?: string;
  added?: number;
  skipped?: number;
  needsPricing?: number;
}> {
  const ar = locale === "ar";
  const guard = await requireMerchant(locale);
  if (guard.error) return { error: guard.error };

  const drafts = input.drafts ?? {};
  for (const draft of Object.values(drafts)) {
    if (draft?.priceSar != null && !isValidPrice(draft.priceSar)) {
      return { error: ar ? "السعر غير صالح." : "Invalid price." };
    }
  }

  const seeds =
    input.mode === "ids"
      ? await loadSeedsByIds(input.ids)
      : await getMasterProductsForFilter({
          categoryIds: input.categoryIds,
          search: input.search,
        });

  if (!seeds.length) {
    return { error: ar ? "لم يتم اختيار أي منتج." : "No products selected." };
  }

  const excluded = new Set(
    input.mode === "filter" ? input.excludeIds ?? [] : []
  );
  const alreadyListed = await getListedMasterIds(guard.merchantId);

  let needsPricing = 0;
  const rows = seeds
    .filter((seed) => !excluded.has(seed.id) && !alreadyListed.has(seed.id))
    .map((seed) => {
      const draft = drafts[seed.id];
      const rawPrice = draft?.priceSar ?? seed.suggestedPriceSar;
      const price = isValidPrice(rawPrice) ? rawPrice : 0;
      const stockQty = normalizeQty(draft?.stockQty);

      // A product with no known price must not go on sale at 0 SAR; add it
      // hidden so the merchant can price it from the Products tab.
      const unpriced = price <= 0;
      if (unpriced) needsPricing += 1;

      return {
        merchant_id: guard.merchantId,
        product_master_id: seed.id,
        source: "master",
        name_ar: seed.name_ar,
        name_en: seed.name_en,
        price_sar: price,
        stock_qty: stockQty,
        unit: seed.base_unit?.trim() || "piece",
        image_url: seed.image_url,
        is_available: stockQty > 0 && !unpriced,
      };
    });

  const considered = seeds.filter((seed) => !excluded.has(seed.id)).length;
  const skipped = considered - rows.length;

  if (!rows.length) {
    return {
      error: ar
        ? "كل المنتجات المختارة موجودة في متجرك بالفعل."
        : "All selected products are already in your store.",
    };
  }

  const supabase = await createClient();
  for (let i = 0; i < rows.length; i += INSERT_CHUNK_SIZE) {
    const chunk = rows.slice(i, i + INSERT_CHUNK_SIZE);
    const { error } = await supabase
      .from("merchant_products")
      .insert(chunk as never);

    if (error) {
      const done = i;
      return {
        error: ar
          ? `تعذر إضافة كل المنتجات. تمت إضافة ${done} منتجاً فقط.`
          : `Could not add all products. Only ${done} were added.`,
      };
    }
  }

  revalidatePath(`/${locale}/merchant/products`);
  revalidatePath(`/${locale}/merchant/download-master-list-new`);
  return { added: rows.length, skipped, needsPricing };
}

async function requireMerchant(
  locale: string
): Promise<{ error?: string; merchantId: string }> {
  const session = await getSessionUser();
  if (!session) {
    return { error: errorMessage("notAuthenticated", locale), merchantId: "" };
  }
  if (session.role !== "merchant" && session.role !== "admin") {
    return { error: errorMessage("notAuthorized", locale), merchantId: "" };
  }

  const merchant = await getMerchantForOwner(session.id);
  if (!merchant) {
    return {
      error:
        locale === "ar"
          ? "لا يوجد متجر مرتبط بحسابك."
          : "No store linked to your account.",
      merchantId: "",
    };
  }

  return { merchantId: merchant.id };
}

async function loadSeedsByIds(ids: string[]): Promise<MasterProductSeed[]> {
  const unique = [...new Set((ids ?? []).filter(Boolean))];
  if (!unique.length) return [];

  const supabase = await createClient();
  const { data } = await supabase
    .from("product_master")
    .select("id, name_ar, name_en, image_url, base_unit, list_price_sar")
    .in("id", unique)
    .eq("is_active", true);

  return ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
    id: row.id as string,
    name_ar: row.name_ar as string,
    name_en: row.name_en as string,
    image_url: (row.image_url as string | null) ?? null,
    base_unit: (row.base_unit as string | null) ?? null,
    suggestedPriceSar: Number(row.list_price_sar ?? 0) || 0,
  }));
}

function isValidPrice(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

function normalizeQty(value: number | undefined): number {
  const qty = Math.floor(Number(value ?? DEFAULT_MASTER_STOCK_QTY));
  if (!Number.isFinite(qty) || qty < 0) return DEFAULT_MASTER_STOCK_QTY;
  return qty;
}
