/**
 * Curated 8-tile "Shop by category" row for the homepage only — a mix of
 * real shop-type filters (`/stores?shopType=`) and the cross-store aisle
 * browse (`/stores/category/`). The full, uncurated shop-type list still
 * powers the /stores page's own filter bar unchanged.
 */
export type HomeCategoryTile = {
  id: string;
  name_en: string;
  name_ar: string;
  iconKey:
    | "basket"
    | "fruit"
    | "dairy"
    | "bread"
    | "meat"
    | "water"
    | "snack"
    | "drinks"
    | "household";
  /** "shopType" filters /stores; "aisle" opens the cross-store category browse. */
  kind: "shopType" | "aisle";
  slug: string;
};

/** Curated 7-tile homepage row — see CLAUDE.md Task 1. Every slug below is a
 * real shop-type or aisle already wired to live navigation/product data;
 * none of these are placeholder targets. */
export const HOME_CATEGORY_TILES: HomeCategoryTile[] = [
  { id: "dairy-eggs", name_en: "Milk & Dairy", name_ar: "ألبان وبيض", iconKey: "dairy", kind: "aisle", slug: "dairy-eggs" },
  { id: "fruits-vegetables", name_en: "Fruits & Vegetables", name_ar: "فواكه وخضار", iconKey: "fruit", kind: "shopType", slug: "fruits-vegetables" },
  { id: "drinks", name_en: "Water & Drinks", name_ar: "مياه ومشروبات", iconKey: "water", kind: "aisle", slug: "drinks" },
  { id: "chips-snacks", name_en: "Snacks", name_ar: "سناكات", iconKey: "snack", kind: "aisle", slug: "chips-snacks" },
  { id: "bakeries-cakes", name_en: "Bakery", name_ar: "مخبوزات", iconKey: "bread", kind: "shopType", slug: "bakeries-cakes" },
  { id: "meat-fish", name_en: "Meat", name_ar: "لحوم", iconKey: "meat", kind: "aisle", slug: "meat-fish" },
  { id: "household-care", name_en: "Household", name_ar: "مستلزمات منزلية", iconKey: "household", kind: "aisle", slug: "household-care" },
];

export function homeCategoryTileHref(
  tile: HomeCategoryTile,
  locale: string,
  addressId?: string | null
): string {
  const qs = addressId ? `?addressId=${addressId}` : "";
  return tile.kind === "shopType"
    ? `/${locale}/stores?shopType=${tile.slug}${qs}`
    : `/${locale}/stores/category/${tile.slug}${qs}`;
}
