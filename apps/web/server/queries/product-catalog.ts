import { createClient } from "@/lib/supabase/server";

export type CatalogProduct = {
  id: string;
  sku: string | null;
  name_ar: string;
  name_en: string;
  image_url: string | null;
  base_unit: string | null;
  suggested_price_sar: number;
  category_name_ar: string | null;
  category_name_en: string | null;
};

/**
 * Shared platform catalog (one product_master row per category + name).
 */
export async function getProductCatalog(
  locale: string,
  _merchantId?: string
): Promise<CatalogProduct[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("product_master")
    .select(
      `
      id,
      sku,
      name_ar,
      name_en,
      image_url,
      base_unit,
      list_price_sar,
      categories ( name_ar, name_en )
    `
    )
    .eq("is_active", true)
    .is("owner_merchant_id", null)
    .order("name_en");

  if (error || !data) return [];

  void locale;

  return (data as Array<Record<string, unknown>>).map((row) => {
    const categories = row.categories as
      | { name_ar: string; name_en: string }
      | { name_ar: string; name_en: string }[]
      | null;
    const cat = Array.isArray(categories) ? categories[0] : categories;
    return {
      id: row.id as string,
      sku: (row.sku as string | null) ?? null,
      name_ar: row.name_ar as string,
      name_en: row.name_en as string,
      image_url: (row.image_url as string | null) ?? null,
      base_unit: (row.base_unit as string | null) ?? null,
      suggested_price_sar: Number(row.list_price_sar ?? 0) || 0,
      category_name_ar: cat?.name_ar ?? null,
      category_name_en: cat?.name_en ?? null,
    };
  });
}
