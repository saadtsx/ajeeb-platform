import { createClient } from "@/lib/supabase/server";
import type { MasterListExportRow } from "@/lib/products/master-list-export";

const PAGE_SIZE = 1000;

type CategoryJoin = {
  name_ar: string | null;
  name_en: string | null;
} | null;

type ProductMasterRow = {
  id: string;
  sku: string | null;
  name_ar: string;
  name_en: string;
  description_ar: string | null;
  description_en: string | null;
  image_url: string | null;
  mean_price_sar: number | string | null;
  categories: CategoryJoin | CategoryJoin[];
};

/**
 * Shared onboarding catalog: every active row in product_master.
 * Product Price comes from mean_price_sar (average across all merchants).
 */
export async function getProductMasterListForExport(): Promise<
  MasterListExportRow[]
> {
  const supabase = await createClient();
  const products: ProductMasterRow[] = [];
  let from = 0;

  for (;;) {
    const { data, error } = await supabase
      .from("product_master")
      .select(
        `
        id,
        sku,
        name_ar,
        name_en,
        description_ar,
        description_en,
        image_url,
        mean_price_sar,
        categories (name_ar, name_en)
      `
      )
      .eq("is_active", true)
      .order("created_at", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error || !data?.length) break;

    products.push(...(data as ProductMasterRow[]));
    if (data.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }

  const mapped = products.map((row) => {
    const category = Array.isArray(row.categories)
      ? row.categories[0] ?? null
      : row.categories;
    const mean = row.mean_price_sar == null ? null : Number(row.mean_price_sar);
    return {
      sku: row.sku,
      categoryEn: category?.name_en?.trim() || "General",
      categoryAr: category?.name_ar?.trim() || "عام",
      nameEn: row.name_en?.trim() || row.name_ar?.trim() || "",
      nameAr: row.name_ar?.trim() || row.name_en?.trim() || "",
      barcode: null,
      priceSar: mean != null && Number.isFinite(mean) ? mean : null,
      imageUrl: row.image_url,
      descriptionEn: row.description_en,
      descriptionAr: row.description_ar,
    };
  });

  // Sort by item number (رقم الصنف) ascending. Numeric SKUs sort numerically
  // so "2" comes before "10"; non-numeric SKUs fall back to locale compare and
  // are pushed to the end.
  return mapped.sort(
    (a, b) => skuSortKey(a.sku) - skuSortKey(b.sku) || compareSku(a.sku, b.sku)
  );
}

function skuSortKey(sku: string | null): number {
  const n = Number((sku ?? "").trim());
  return Number.isFinite(n) ? n : Number.POSITIVE_INFINITY;
}

function compareSku(a: string | null, b: string | null): number {
  return (a ?? "").localeCompare(b ?? "", undefined, { numeric: true });
}
