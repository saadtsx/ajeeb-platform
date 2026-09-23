import { createClient } from "@/lib/supabase/server";

export const MASTER_CATALOG_PAGE_SIZE = 20;

/** Rows pulled per round trip when resolving a whole filter server-side. */
const BULK_FETCH_SIZE = 1000;

export type MasterCatalogItem = {
  id: string;
  sku: string | null;
  nameAr: string;
  nameEn: string;
  displayName: string;
  categoryId: string | null;
  categoryName: string | null;
  imageUrl: string | null;
  unit: string;
  suggestedPriceSar: number;
  alreadyAdded: boolean;
};

export type MasterCatalogPage = {
  items: MasterCatalogItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type MasterCatalogFilter = {
  categoryIds?: string[];
  search?: string;
};

type CategoryJoin = { name_ar: string | null; name_en: string | null } | null;

type MasterRow = {
  id: string;
  sku: string | null;
  name_ar: string;
  name_en: string;
  image_url: string | null;
  base_unit: string | null;
  category_id: string | null;
  list_price_sar: number | string | null;
  mean_price_sar?: number | string | null;
  categories: CategoryJoin | CategoryJoin[];
};

export type MasterProductSeed = {
  id: string;
  name_ar: string;
  name_en: string;
  image_url: string | null;
  base_unit: string | null;
  suggestedPriceSar: number;
};

const BASE_COLUMNS = `
  id,
  sku,
  name_ar,
  name_en,
  image_url,
  base_unit,
  category_id,
  list_price_sar,
  categories (name_ar, name_en)
`;

// mean_price_sar ships in migration 00020; fall back when it hasn't been applied.
const COLUMNS_WITH_MEAN = BASE_COLUMNS.replace(
  "list_price_sar,",
  "list_price_sar,\n  mean_price_sar,"
);

const SEED_COLUMNS = "id, name_ar, name_en, image_url, base_unit, list_price_sar";
const SEED_COLUMNS_WITH_MEAN = `${SEED_COLUMNS}, mean_price_sar`;

/** Shared so the paged view and the bulk add always match the same rows. */
function searchExpression(search?: string): string | null {
  const term = search?.trim();
  if (!term) return null;
  const escaped = term.replace(/[%,]/g, " ");
  return `name_en.ilike.%${escaped}%,name_ar.ilike.%${escaped}%,sku.ilike.%${escaped}%`;
}

function cleanCategoryIds(categoryIds?: string[]): string[] {
  return (categoryIds ?? []).filter(Boolean);
}

export type MasterCatalogQuery = MasterCatalogFilter & {
  merchantId: string;
  locale: string;
  page?: number;
  pageSize?: number;
};

/**
 * One page of the shared product_master catalog, flagged with whether this
 * merchant already lists each product.
 */
export async function getMasterCatalogPage({
  merchantId,
  locale,
  categoryIds,
  search,
  page = 1,
  pageSize = MASTER_CATALOG_PAGE_SIZE,
}: MasterCatalogQuery): Promise<MasterCatalogPage> {
  const supabase = await createClient();
  const safePage = Math.max(1, Math.floor(page) || 1);
  const from = (safePage - 1) * pageSize;
  const to = from + pageSize - 1;
  const categories = cleanCategoryIds(categoryIds);
  const expression = searchExpression(search);

  const runQuery = async (columns: string) => {
    let query = supabase
      .from("product_master")
      .select(columns)
      .eq("is_active", true);
    if (categories.length) query = query.in("category_id", categories);
    if (expression) query = query.or(expression);
    return query.order("name_en", { ascending: true }).range(from, to);
  };

  let countQuery = supabase
    .from("product_master")
    .select("id", { count: "estimated", head: true })
    .eq("is_active", true);
  if (categories.length) countQuery = countQuery.in("category_id", categories);
  if (expression) countQuery = countQuery.or(expression);

  let [{ data, error }, countResult] = await Promise.all([
    runQuery(COLUMNS_WITH_MEAN),
    countQuery,
  ]);
  if (error) {
    [{ data, error }, countResult] = await Promise.all([
      runQuery(BASE_COLUMNS),
      countQuery,
    ]);
  }
  const count = countResult.count;

  if (error || !data) {
    return { items: [], total: 0, page: safePage, pageSize, totalPages: 0 };
  }

  const rows = data as unknown as MasterRow[];
  const addedIds = await getListedMasterIds(
    merchantId,
    rows.map((r) => r.id)
  );

  const ar = locale === "ar";
  const items: MasterCatalogItem[] = rows.map((row) => {
    const category = Array.isArray(row.categories)
      ? row.categories[0] ?? null
      : row.categories;
    const nameEn = row.name_en?.trim() || row.name_ar?.trim() || "";
    const nameAr = row.name_ar?.trim() || row.name_en?.trim() || "";

    return {
      id: row.id,
      sku: row.sku,
      nameAr,
      nameEn,
      displayName: ar ? nameAr || nameEn : nameEn || nameAr,
      categoryId: row.category_id,
      categoryName: category
        ? (ar ? category.name_ar : category.name_en) ?? null
        : null,
      imageUrl: row.image_url,
      unit: row.base_unit?.trim() || "piece",
      suggestedPriceSar: pickSuggestedPrice(row),
      alreadyAdded: addedIds.has(row.id),
    };
  });

  const total = count ?? 0;
  return {
    items,
    total,
    page: safePage,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

/**
 * Every product matching a filter, resolved server-side so a "select all" of
 * thousands of rows never has to travel through the browser.
 */
export async function getMasterProductsForFilter(
  filter: MasterCatalogFilter
): Promise<MasterProductSeed[]> {
  const supabase = await createClient();
  const categories = cleanCategoryIds(filter.categoryIds);
  const expression = searchExpression(filter.search);
  const seeds: MasterProductSeed[] = [];
  let columns = SEED_COLUMNS_WITH_MEAN;
  let from = 0;

  for (;;) {
    let query = supabase
      .from("product_master")
      .select(columns)
      .eq("is_active", true);

    if (categories.length) query = query.in("category_id", categories);
    if (expression) query = query.or(expression);

    const { data, error } = await query
      .order("name_en", { ascending: true })
      .range(from, from + BULK_FETCH_SIZE - 1);

    if (error) {
      if (columns === SEED_COLUMNS_WITH_MEAN) {
        columns = SEED_COLUMNS;
        continue;
      }
      break;
    }

    const rows = (data ?? []) as unknown as MasterRow[];
    if (!rows.length) break;

    for (const row of rows) {
      seeds.push({
        id: row.id,
        name_ar: row.name_ar,
        name_en: row.name_en,
        image_url: row.image_url,
        base_unit: row.base_unit,
        suggestedPriceSar: pickSuggestedPrice(row),
      });
    }

    if (rows.length < BULK_FETCH_SIZE) break;
    from += BULK_FETCH_SIZE;
  }

  return seeds;
}

/** Master ids this merchant already lists. Omit `masterIds` to load them all. */
export async function getListedMasterIds(
  merchantId: string,
  masterIds?: string[]
): Promise<Set<string>> {
  if (masterIds && !masterIds.length) return new Set();

  const supabase = await createClient();
  const set = new Set<string>();
  let from = 0;

  for (;;) {
    const base = supabase
      .from("merchant_products")
      .select("product_master_id")
      .eq("merchant_id", merchantId)
      .not("product_master_id", "is", null);

    const query = masterIds ? base.in("product_master_id", masterIds) : base;
    const { data, error } = await query.range(from, from + BULK_FETCH_SIZE - 1);
    if (error) break;

    const rows = (data ?? []) as unknown as Array<{
      product_master_id: string | null;
    }>;
    if (!rows.length) break;

    for (const row of rows) {
      if (row.product_master_id) set.add(row.product_master_id);
    }

    if (rows.length < BULK_FETCH_SIZE) break;
    from += BULK_FETCH_SIZE;
  }

  return set;
}

function pickSuggestedPrice(row: {
  mean_price_sar?: number | string | null;
  list_price_sar?: number | string | null;
}): number {
  const mean = Number(row.mean_price_sar ?? 0);
  if (Number.isFinite(mean) && mean > 0) return mean;
  const list = Number(row.list_price_sar ?? 0);
  return Number.isFinite(list) && list > 0 ? list : 0;
}
