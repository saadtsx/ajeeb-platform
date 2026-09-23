"use server";

import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth/get-session";
import { errorMessage } from "@/lib/errors/messages";
import {
  buildVariantProductName,
  catalogMasterNamesMatch,
  categorySlugFromName,
  inferUnitFromName,
  parseCatalogSheetRows,
  type ParsedCatalogRow,
} from "@/lib/products/catalog-import";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getMerchantForOwner } from "@/server/queries/merchants";

function isSpreadsheet(file: File): boolean {
  const name = file.name.toLowerCase();
  return (
    name.endsWith(".xlsx") ||
    name.endsWith(".xls") ||
    name.endsWith(".csv") ||
    file.type.includes("sheet") ||
    file.type === "text/csv"
  );
}

async function ensureCategoryId(
  admin: ReturnType<typeof createAdminClient>,
  categoryEn: string,
  categoryAr: string
): Promise<string> {
  const slug = categorySlugFromName(categoryEn);
  const { data: existing } = await admin
    .from("categories")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();

  if (existing && (existing as { id: string }).id) {
    const id = (existing as { id: string }).id;
    // Keep category labels current when a later spreadsheet supplies better
    // English/Arabic names, and reactivate categories used by an import.
    await admin
      .from("categories")
      .update({
        name_en: categoryEn || slug,
        name_ar: categoryAr || categoryEn || slug,
        is_active: true,
      } as never)
      .eq("id", id);
    return id;
  }

  const { data: created, error } = await admin
    .from("categories")
    .insert({
      slug,
      name_en: categoryEn || slug,
      name_ar: categoryAr || categoryEn || slug,
      is_active: true,
      sort_order: 100,
    } as never)
    .select("id")
    .single();

  if (error || !created) {
    // Race: another insert may have created the slug
    const { data: again } = await admin
      .from("categories")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();
    if (again && (again as { id: string }).id) {
      return (again as { id: string }).id;
    }
    throw new Error(error?.message ?? "Could not create category");
  }

  return (created as { id: string }).id;
}

async function uploadCatalogImage(
  admin: ReturnType<typeof createAdminClient>,
  sku: string,
  file: File
): Promise<string | null> {
  const { convertCatalogImageToWebp, isCatalogImageFile } = await import(
    "@/lib/products/catalog-image"
  );
  if (!isCatalogImageFile(file)) return null;

  const converted = await convertCatalogImageToWebp(file);
  const bytes = converted?.bytes ?? Buffer.from(await file.arrayBuffer());
  const fileName = converted?.fileName ?? `${file.name.replace(/[^\w.\-]+/g, "_")}`;
  const contentType = converted ? "image/webp" : file.type || "image/png";
  const path = `catalog/${sku}/${Date.now()}-${fileName}`;

  const { error } = await admin.storage
    .from("product-images")
    .upload(path, bytes, { upsert: true, contentType });
  if (error) return null;
  const { data } = admin.storage.from("product-images").getPublicUrl(path);
  return data.publicUrl;
}

/** Shared platform catalog: one row per category + product name. */
async function findSharedProductMaster(
  admin: ReturnType<typeof createAdminClient>,
  categoryId: string,
  nameEn: string,
  nameAr: string
): Promise<{ id: string; image_url: string | null; sku: string | null } | null> {
  const { data, error } = await admin
    .from("product_master")
    .select("id, image_url, sku, name_en, name_ar")
    .eq("category_id", categoryId)
    .is("owner_merchant_id", null);

  if (error || !data?.length) return null;

  for (const row of data as Array<{
    id: string;
    image_url: string | null;
    sku: string | null;
    name_en: string;
    name_ar: string;
  }>) {
    if (catalogMasterNamesMatch(nameEn, nameAr, row)) {
      return row;
    }
  }
  return null;
}

export async function importProductCatalogAction(
  locale: string,
  formData: FormData
): Promise<{
  error?: string;
  imported?: number;
  merchantProducts?: number;
}> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "merchant" && session.role !== "admin") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  let merchantId: string | null = null;
  if (session.role === "merchant") {
    const merchant = await getMerchantForOwner(session.id);
    if (!merchant) {
      return {
        error:
          locale === "ar"
            ? "لا يوجد متجر مرتبط بحسابك."
            : "No store linked to your account.",
      };
    }
    merchantId = merchant.id;
  }

  const spreadsheet = formData.get("catalogFile") as File | null;
  if (!spreadsheet || spreadsheet.size === 0 || !isSpreadsheet(spreadsheet)) {
    return {
      error:
        locale === "ar"
          ? "يرجى رفع ملف Excel أو CSV للمنتجات."
          : "Please upload an Excel or CSV product list.",
    };
  }

  const imageFiles = formData
    .getAll("images")
    .filter((v): v is File => v instanceof File && v.size > 0);
  const { findCatalogImage } = await import("@/lib/products/catalog-image");

  let rows: ParsedCatalogRow[];
  try {
    const XLSX = await import("xlsx");
    const buffer = Buffer.from(await spreadsheet.arrayBuffer());
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
      return {
        error: locale === "ar" ? "الملف فارغ." : "The spreadsheet is empty.",
      };
    }
    const sheet = workbook.Sheets[sheetName];
    const raw = XLSX.utils.sheet_to_json(sheet, {
      header: 1,
      defval: null,
      raw: true,
    }) as unknown[][];
    rows = parseCatalogSheetRows(raw);
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : locale === "ar"
            ? "تعذر قراءة ملف المنتجات."
            : "Could not read the product file.",
    };
  }

  if (!rows.length) {
    return {
      error:
        locale === "ar"
          ? "لم يتم العثور على منتجات في الملف."
          : "No products found in the file.",
    };
  }

  const admin = createAdminClient();
  let imported = 0;
  let merchantProducts = 0;

  for (const row of rows) {
    const categoryId = await ensureCategoryId(
      admin,
      row.categoryEn,
      row.categoryAr
    );

    let imageUrl: string | null = null;
    const imageFile = findCatalogImage(imageFiles, row.photoFileName, row.sku);
    if (imageFile) {
      imageUrl = await uploadCatalogImage(admin, row.sku, imageFile);
    }

    const unit = inferUnitFromName(row.nameEn) || inferUnitFromName(row.nameAr);
    const description = row.sourceUrl
      ? `Source: ${row.sourceUrl}${row.barcode ? ` | Barcode: ${row.barcode}` : ""}`
      : row.barcode
        ? `Barcode: ${row.barcode}`
        : null;

    // One shared product_master per category + product name; each merchant
    // gets their own merchant_products row.
    const existingRow = await findSharedProductMaster(
      admin,
      categoryId,
      row.nameEn,
      row.nameAr
    );

    let productMasterId: string | null = null;
    const finalImageUrl = imageUrl ?? existingRow?.image_url ?? null;

    if (existingRow) {
      const { error } = await admin
        .from("product_master")
        .update({
          category_id: categoryId,
          name_en: row.nameEn,
          name_ar: row.nameAr,
          description_en: description,
          base_unit: unit,
          list_price_sar: row.priceSar,
          image_url: finalImageUrl,
          is_active: true,
          owner_merchant_id: null,
        } as never)
        .eq("id", existingRow.id);
      if (!error) {
        imported += 1;
        productMasterId = existingRow.id;
      }
    } else {
      const { data: created, error } = await admin
        .from("product_master")
        .insert({
          sku: row.sku,
          owner_merchant_id: null,
          category_id: categoryId,
          name_en: row.nameEn,
          name_ar: row.nameAr,
          description_en: description,
          base_unit: unit,
          list_price_sar: row.priceSar,
          image_url: finalImageUrl,
          is_active: true,
        } as never)
        .select("id")
        .single();
      if (!error && created) {
        imported += 1;
        productMasterId = (created as { id: string }).id;
      }
    }

    // A merchant upload is both a shared catalog import and a store listing
    // import. Re-importing the same SKU updates the listing instead of
    // creating duplicates.
    if (merchantId && productMasterId) {
      const { data: existingListing } = await admin
        .from("merchant_products")
        .select("id")
        .eq("merchant_id", merchantId)
        .eq("product_master_id", productMasterId)
        .eq("unit", unit)
        .limit(1)
        .maybeSingle();

      if (existingListing) {
        const { error } = await admin
          .from("merchant_products")
          .update({
            source: "master",
            name_en: row.nameEn,
            name_ar: row.nameAr,
            price_sar: row.priceSar,
            unit,
            image_url: finalImageUrl,
          } as never)
          .eq("id", (existingListing as { id: string }).id);
        if (!error) merchantProducts += 1;
      } else {
        const { error } = await admin.from("merchant_products").insert({
          merchant_id: merchantId,
          product_master_id: productMasterId,
          source: "master",
          name_en: row.nameEn,
          name_ar: row.nameAr,
          price_sar: row.priceSar,
          stock_qty: 10,
          unit,
          image_url: finalImageUrl,
          is_available: true,
        } as never);
        if (!error) merchantProducts += 1;
      }
    }
  }

  revalidatePath(`/${locale}/merchant/upload-products`);
  revalidatePath(`/${locale}/merchant/products`);
  revalidatePath(`/${locale}/merchant/download-master-list-new`);
  revalidatePath(`/${locale}/admin/products`);

  return { imported, merchantProducts };
}

export type CatalogPickItem = {
  productMasterId: string;
  priceSar: number;
  unit: string;
  stockQty?: number;
  nameEn?: string;
  nameAr?: string;
};

function unitToSkuSuffix(unit: string): string {
  return unit
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9.\-]/g, "")
    .slice(0, 40);
}

async function ensureVariantCatalogProduct(
  admin: ReturnType<typeof createAdminClient>,
  source: {
    id: string;
    sku: string | null;
    name_ar: string;
    name_en: string;
    image_url: string | null;
    base_unit: string | null;
    category_id: string | null;
  },
  unit: string,
  priceSar: number,
  nameEn: string,
  nameAr: string
): Promise<string> {
  const pack = unit.trim() || "piece";
  const originalUnit = (source.base_unit || "").trim().toLowerCase();
  const sameAsSource = originalUnit === pack.toLowerCase();

  const finalNameEn =
    buildVariantProductName(nameEn || source.name_en, pack) ||
    buildVariantProductName(source.name_en, pack);
  const finalNameAr =
    buildVariantProductName(nameAr || source.name_ar, pack) ||
    buildVariantProductName(source.name_ar, pack);

  const categoryId = source.category_id;
  if (!categoryId) return source.id;

  if (sameAsSource) {
    const existing = await findSharedProductMaster(
      admin,
      categoryId,
      finalNameEn,
      finalNameAr
    );
    if (existing) return existing.id;
    return source.id;
  }

  const existingVariant = await findSharedProductMaster(
    admin,
    categoryId,
    finalNameEn,
    finalNameAr
  );

  if (existingVariant) {
    await admin
      .from("product_master")
      .update({
        name_en: finalNameEn,
        name_ar: finalNameAr,
        category_id: categoryId,
        base_unit: pack,
        list_price_sar: priceSar,
        image_url: source.image_url,
        is_active: true,
        owner_merchant_id: null,
      } as never)
      .eq("id", existingVariant.id);
    return existingVariant.id;
  }

  const baseSku = (source.sku || source.id.slice(0, 8)).trim();
  const variantSku = `${baseSku}-${unitToSkuSuffix(pack) || "custom"}`;

  const { data: created, error } = await admin
    .from("product_master")
    .insert({
      sku: variantSku,
      owner_merchant_id: null,
      category_id: categoryId,
      name_en: finalNameEn,
      name_ar: finalNameAr,
      base_unit: pack,
      list_price_sar: priceSar,
      image_url: source.image_url,
      is_active: true,
    } as never)
    .select("id")
    .single();

  if (error || !created) {
    throw new Error(error?.message ?? "Could not create catalog variant");
  }

  return (created as { id: string }).id;
}

export async function addCatalogProductsToStoreAction(
  locale: string,
  items: CatalogPickItem[]
): Promise<{ error?: string; added?: number }> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "merchant") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const merchant = await getMerchantForOwner(session.id);
  if (!merchant) {
    return {
      error:
        locale === "ar"
          ? "لا يوجد متجر مرتبط بحسابك."
          : "No store linked to your account.",
    };
  }

  if (!items.length) {
    return {
      error:
        locale === "ar"
          ? "اختر منتجاً واحداً على الأقل."
          : "Select at least one product.",
    };
  }

  const supabase = await createClient();
  const admin = createAdminClient();
  let added = 0;

  for (const item of items) {
    if (!item.productMasterId) continue;
    const price = Number(item.priceSar);
    if (!Number.isFinite(price) || price < 0) continue;

    const { data: master } = await admin
      .from("product_master")
      .select(
        "id, sku, name_ar, name_en, image_url, base_unit, category_id, owner_merchant_id"
      )
      .eq("id", item.productMasterId)
      .maybeSingle();

    if (!master) continue;
    const pm = master as {
      id: string;
      sku: string | null;
      name_ar: string;
      name_en: string;
      image_url: string | null;
      base_unit: string | null;
      category_id: string | null;
      owner_merchant_id: string | null;
    };

    // Reject picks that point at another merchant's private catalog row.
    if (pm.owner_merchant_id && pm.owner_merchant_id !== merchant.id) continue;

    const unit = (item.unit || pm.base_unit || "piece").trim() || "piece";
    const stockQty =
      typeof item.stockQty === "number" && item.stockQty >= 0
        ? Math.floor(item.stockQty)
        : 10;

    const nameEn = buildVariantProductName(
      (item.nameEn || pm.name_en).trim(),
      unit
    );
    const nameAr = buildVariantProductName(
      (item.nameAr || pm.name_ar).trim(),
      unit
    );

    let catalogId = pm.id;
    try {
      catalogId = await ensureVariantCatalogProduct(
        admin,
        pm,
        unit,
        price,
        nameEn,
        nameAr
      );
    } catch {
      continue;
    }

    const { error } = await supabase.from("merchant_products").insert({
      merchant_id: merchant.id,
      product_master_id: catalogId,
      source: "master",
      name_en: nameEn,
      name_ar: nameAr,
      price_sar: price,
      stock_qty: stockQty,
      unit,
      image_url: pm.image_url,
      is_available: stockQty > 0,
    } as never);

    if (!error) added += 1;
  }

  if (!added) {
    return {
      error:
        locale === "ar"
          ? "تعذر إضافة المنتجات إلى متجرك."
          : "Could not add products to your store.",
    };
  }

  revalidatePath(`/${locale}/merchant/products`);
  revalidatePath(`/${locale}/merchant/upload-products`);
  revalidatePath(`/${locale}/merchant/onboarding`);

  return { added };
}
