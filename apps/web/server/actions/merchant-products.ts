"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth/get-session";
import { errorMessage } from "@/lib/errors/messages";
import {
  buildVariantProductName,
  inferUnitFromName,
  normalizePackUnit,
  packUnitKey,
  productNameKey,
  stripPackSizeFromName,
} from "@/lib/products/catalog-import";
import { createMerchantProductSchema } from "@/lib/validations/merchant-product";

async function assertMerchantOwnsProduct(
  productId: string,
  userId: string
): Promise<{ error?: string; merchantId?: string }> {
  const supabase = await createClient();
  const { data: product } = await supabase
    .from("merchant_products")
    .select("id, merchant_id, merchants!inner(owner_user_id)")
    .eq("id", productId)
    .single();

  if (!product) return { error: "orderNotFound" };

  const row = product as {
    merchant_id: string;
    merchants: { owner_user_id: string } | { owner_user_id: string }[];
  };
  const merchant = Array.isArray(row.merchants)
    ? row.merchants[0]
    : row.merchants;

  if (!merchant || merchant.owner_user_id !== userId) {
    return { error: "notAuthorized" };
  }

  return { merchantId: row.merchant_id };
}

export async function toggleMerchantProductAvailabilityAction(
  locale: string,
  productId: string,
  isAvailable: boolean
): Promise<{ error?: string }> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "merchant" && session.role !== "admin") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const owned = await assertMerchantOwnsProduct(productId, session.id);
  if (owned.error) {
    return {
      error: errorMessage(
        owned.error === "orderNotFound" ? "orderNotFound" : "notAuthorized",
        locale
      ),
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("merchant_products")
    .update({ is_available: isAvailable } as never)
    .eq("id", productId);

  if (error) {
    return {
      error:
        locale === "ar"
          ? "تعذر تحديث توفر المنتج."
          : "Could not update product availability.",
    };
  }

  revalidatePath(`/${locale}/merchant/products`);
  return {};
}

/**
 * Single edit path for an existing listing: set a new price and/or book in a
 * stock arrival. Received quantity is added on top of the current stock.
 */
export async function updateMerchantProductAction(
  locale: string,
  productId: string,
  input: { priceSar?: number; receivedQty?: number }
): Promise<{ error?: string; stockQty?: number }> {
  const ar = locale === "ar";
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "merchant" && session.role !== "admin") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const hasPrice = input.priceSar != null;
  const price = Number(input.priceSar);
  if (hasPrice && (!Number.isFinite(price) || price < 0)) {
    return { error: ar ? "السعر غير صالح." : "Invalid price." };
  }

  const hasArrival = input.receivedQty != null && Number(input.receivedQty) !== 0;
  const receivedQty = Math.floor(Number(input.receivedQty));
  if (hasArrival && (!Number.isFinite(receivedQty) || receivedQty <= 0)) {
    return {
      error: ar ? "كمية الاستلام غير صالحة." : "Invalid received quantity.",
    };
  }

  if (!hasPrice && !hasArrival) {
    return { error: ar ? "لا يوجد تغيير للحفظ." : "Nothing to update." };
  }

  const owned = await assertMerchantOwnsProduct(productId, session.id);
  if (owned.error) {
    return {
      error: errorMessage(
        owned.error === "orderNotFound" ? "orderNotFound" : "notAuthorized",
        locale
      ),
    };
  }

  const supabase = await createClient();
  const { data: current, error: readError } = await supabase
    .from("merchant_products")
    .select("stock_qty")
    .eq("id", productId)
    .maybeSingle();

  if (readError || !current) {
    return { error: ar ? "تعذر قراءة المنتج." : "Could not read product." };
  }

  const currentStock = Math.max(
    0,
    Number((current as { stock_qty: number }).stock_qty) || 0
  );
  const patch: Record<string, unknown> = {};
  if (hasPrice) patch.price_sar = price;
  if (hasArrival) {
    patch.stock_qty = currentStock + receivedQty;
    patch.is_available = currentStock + receivedQty > 0;
  }

  const { error } = await supabase
    .from("merchant_products")
    .update(patch as never)
    .eq("id", productId);

  if (error) {
    return { error: ar ? "تعذر تحديث المنتج." : "Could not update product." };
  }

  revalidatePath(`/${locale}/merchant/products`);
  return {
    stockQty: hasArrival ? currentStock + receivedQty : currentStock,
  };
}

/**
 * Create another pack size of an existing listing (e.g. a 5 kg sack next to
 * the 1 kg pack). The new row keeps the source catalog link and image.
 */
export async function addSimilarMerchantProductAction(
  locale: string,
  productId: string,
  input: { unit: string; priceSar: number; stockQty?: number }
): Promise<{ error?: string }> {
  const ar = locale === "ar";
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "merchant" && session.role !== "admin") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const unit = normalizePackUnit(input.unit ?? "");
  if (!unit) {
    return { error: ar ? "اختر الوحدة أو الحجم." : "Choose a pack size." };
  }

  const price = Number(input.priceSar);
  if (!Number.isFinite(price) || price < 0) {
    return { error: ar ? "السعر غير صالح." : "Invalid price." };
  }

  const stockQty = Math.max(0, Math.floor(Number(input.stockQty ?? 10)) || 10);

  const owned = await assertMerchantOwnsProduct(productId, session.id);
  if (owned.error || !owned.merchantId) {
    return {
      error: errorMessage(
        owned.error === "orderNotFound" ? "orderNotFound" : "notAuthorized",
        locale
      ),
    };
  }

  const supabase = await createClient();
  const { data: source, error: readError } = await supabase
    .from("merchant_products")
    .select("product_master_id, name_ar, name_en, image_url, source")
    .eq("id", productId)
    .maybeSingle();

  if (readError || !source) {
    return { error: ar ? "تعذر قراءة المنتج." : "Could not read product." };
  }

  const row = source as {
    product_master_id: string | null;
    name_ar: string;
    name_en: string;
    image_url: string | null;
    source: string;
  };

  const baseNameEn = stripPackSizeFromName(row.name_en) || row.name_en;
  const baseNameAr = stripPackSizeFromName(row.name_ar) || row.name_ar;
  const nameEn = buildVariantProductName(baseNameEn, unit);
  const nameAr = buildVariantProductName(baseNameAr, unit);

  // Compare on normalized keys so "3kg" is caught by an existing "3 kg".
  const { data: siblings } = await supabase
    .from("merchant_products")
    .select("name_ar, name_en, unit")
    .eq("merchant_id", owned.merchantId);

  const wantedUnit = packUnitKey(unit);
  const wantedNameEn = productNameKey(baseNameEn);
  const wantedNameAr = productNameKey(baseNameAr);

  const duplicate = (
    (siblings ?? []) as Array<{
      name_ar: string;
      name_en: string;
      unit: string | null;
    }>
  ).find((row) => {
    const sameProduct =
      productNameKey(row.name_en) === wantedNameEn ||
      productNameKey(row.name_ar) === wantedNameAr;
    if (!sameProduct) return false;

    // Prefer the stored unit, then fall back to a size embedded in the title
    // so older rows still collide with equivalent sizes like 1500 g ≈ 1.5 kg.
    const existingKeys = [
      packUnitKey(row.unit ?? ""),
      packUnitKey(inferUnitFromName(row.name_en)),
      packUnitKey(inferUnitFromName(row.name_ar)),
    ].filter(Boolean);

    return existingKeys.includes(wantedUnit);
  });

  if (duplicate) {
    const existingName = ar
      ? duplicate.name_ar || duplicate.name_en
      : duplicate.name_en || duplicate.name_ar;
    return {
      error: ar
        ? `منتج مشابه موجود بالفعل: ${existingName}`
        : `Similar product already exists: ${existingName}`,
    };
  }

  const { error } = await supabase.from("merchant_products").insert({
    merchant_id: owned.merchantId,
    product_master_id: row.product_master_id,
    source: row.source,
    name_en: nameEn,
    name_ar: nameAr,
    price_sar: price,
    stock_qty: stockQty,
    unit,
    image_url: row.image_url,
    is_available: stockQty > 0,
  } as never);

  if (error) {
    return { error: ar ? "تعذر إضافة المنتج." : "Could not add product." };
  }

  revalidatePath(`/${locale}/merchant/products`);
  return {};
}

async function getOwnedMerchantId(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("merchants")
    .select("id")
    .eq("owner_user_id", userId)
    .maybeSingle();
  return (data as { id: string } | null)?.id ?? null;
}

export async function createMerchantProductAction(
  locale: string,
  formData: FormData
): Promise<{ error?: string }> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "merchant") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const parsed = createMerchantProductSchema.safeParse({
    nameAr: formData.get("nameAr"),
    nameEn: formData.get("nameEn"),
    priceSar: formData.get("priceSar"),
    stockQty: formData.get("stockQty") || 0,
    unit: formData.get("unit") || "piece",
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.errors[0]?.message ??
        (locale === "ar" ? "بيانات غير صالحة." : "Invalid input."),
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

  const { nameAr, nameEn, priceSar, stockQty, unit } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("merchant_products").insert({
    merchant_id: merchantId,
    source: "custom",
    name_ar: nameAr,
    name_en: nameEn,
    price_sar: priceSar,
    stock_qty: stockQty,
    unit,
    is_available: stockQty > 0,
  } as never);

  if (error) {
    return {
      error:
        locale === "ar" ? "تعذر إضافة المنتج." : "Could not add product.",
    };
  }

  revalidatePath(`/${locale}/merchant/products`);
  return {};
}
