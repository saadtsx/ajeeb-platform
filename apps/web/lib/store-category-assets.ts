import type { MerchantProductRow } from "@/server/queries/products";

const BASE = "/images/ajeeb/store-categories";

/** URL slug for store category routes — `/stores/[id]/category/[slug]` */
export type StoreCategoryTileId =
  | "new"
  | "offers"
  | "dairy-eggs"
  | "bakery-desserts"
  | "cans-jars"
  | "coffee-tea"
  | "chips-snacks"
  | "grab-go"
  | "meat-fish"
  | "pasta-rice-more"
  | "oils-vinegar"
  | "herbs-spices"
  | "nuts-seeds"
  | "cereals-packets"
  | "drinks"
  | "beauty-personal-care"
  | "household-care";

export type StoreCategoryTile = {
  id: StoreCategoryTileId;
  name_en: string;
  name_ar: string;
  image: string;
};

export type StoreCategoryTileWithHref = StoreCategoryTile & { href: string };

/** Curated 16-aisle storefront grid (category-first browsing). */
export const STORE_CATEGORY_TILES: StoreCategoryTile[] = [
  { id: "new", name_en: "New", name_ar: "جديد", image: `${BASE}/new.png` },
  { id: "offers", name_en: "Offers", name_ar: "عروض", image: `${BASE}/offers.png` },
  {
    id: "dairy-eggs",
    name_en: "Dairy & Eggs",
    name_ar: "ألبان وبيض",
    image: `${BASE}/dairy-eggs.png`,
  },
  {
    id: "bakery-desserts",
    name_en: "Bakery & Desserts",
    name_ar: "مخبوزات وحلويات",
    image: `${BASE}/bakery-desserts.png`,
  },
  {
    id: "cans-jars",
    name_en: "Cans & Jars",
    name_ar: "معلبات ومرطبانات",
    image: `${BASE}/cans-jars.png`,
  },
  {
    id: "coffee-tea",
    name_en: "Coffee & Tea",
    name_ar: "قهوة وشاي",
    image: `${BASE}/coffee-tea.png`,
  },
  {
    id: "chips-snacks",
    name_en: "Chips & Snacks",
    name_ar: "شيبس وسناكات",
    image: `${BASE}/chips-snacks.png`,
  },
  { id: "grab-go", name_en: "Grab & Go", name_ar: "جاهز للأخذ", image: `${BASE}/grab-go.png` },
  {
    id: "meat-fish",
    name_en: "Meat & Fish",
    name_ar: "لحوم وأسماك",
    image: `${BASE}/meat-fish.png`,
  },
  {
    id: "pasta-rice-more",
    name_en: "Pasta, Rice & More",
    name_ar: "معكرونة وأرز والمزيد",
    image: `${BASE}/pasta-rice-more.png`,
  },
  {
    id: "oils-vinegar",
    name_en: "Oils & Vinegar",
    name_ar: "زيوت وخل",
    image: `${BASE}/oils-vinegar.png`,
  },
  {
    id: "herbs-spices",
    name_en: "Herbs & Spices",
    name_ar: "أعشاب وتوابل",
    image: `${BASE}/herbs-spices.png`,
  },
  {
    id: "nuts-seeds",
    name_en: "Nuts & Seeds",
    name_ar: "مكسرات وبذور",
    image: `${BASE}/nuts-seeds.png`,
  },
  {
    id: "cereals-packets",
    name_en: "Cereals & Packets",
    name_ar: "حبوب وفطور",
    image: `${BASE}/cereals-packets.png`,
  },
  { id: "drinks", name_en: "Drinks", name_ar: "مشروبات", image: `${BASE}/drinks.png` },
  {
    id: "beauty-personal-care",
    name_en: "Beauty & Personal Care",
    name_ar: "جمال وعناية شخصية",
    image: `${BASE}/beauty-personal-care.png`,
  },
  {
    id: "household-care",
    name_en: "Household",
    name_ar: "مستلزمات منزلية",
    image: `${BASE}/household-care.png`,
  },
];

const TILE_IDS = new Set(STORE_CATEGORY_TILES.map((t) => t.id));

export function isStoreCategoryTileId(value: string): value is StoreCategoryTileId {
  return TILE_IDS.has(value as StoreCategoryTileId);
}

export function getStoreCategoryTile(id: StoreCategoryTileId): StoreCategoryTile {
  const tile = STORE_CATEGORY_TILES.find((t) => t.id === id);
  if (!tile) throw new Error(`Unknown store category: ${id}`);
  return tile;
}

/** Keyword + Supabase slug mapping for aisle filters. */
const TILE_MATCHERS: Record<
  StoreCategoryTileId,
  { slugs?: string[]; keywords?: RegExp }
> = {
  new: {},
  offers: {},
  "dairy-eggs": {
    slugs: ["dairy"],
    keywords: /milk|حليب|لبن|egg|بيض|cheese|جبن|yogurt|زبادي/i,
  },
  "bakery-desserts": {
    slugs: ["bakery"],
    keywords: /bread|خبز|cake|كيك|pastry|معجنات|dessert|حلو|croissant|كرواسون/i,
  },
  "cans-jars": { keywords: /can|معلبات|jar|مرطبان|tuna|تونة|pickle|مخلل|sauce|صلصة/i },
  "coffee-tea": { keywords: /coffee|قهوة|tea|شاي|nescafe|نسكافيه/i },
  "chips-snacks": {
    slugs: ["snacks"],
    keywords: /chip|شيبس|snack|سناك|cracker|بسك|chocolate|شوكول|candy|حلوى|popcorn/i,
  },
  "grab-go": { keywords: /sandwich|ساندو|ready|جاهز|meal|wrap/i },
  "meat-fish": {
    slugs: ["meat"],
    keywords: /meat|لحم|chicken|دجاج|fish|سمك|beef|لحمة|salmon/i,
  },
  "pasta-rice-more": {
    slugs: ["pantry", "grocery"],
    keywords: /rice|أرز|pasta|معكرونة|noodle|نودل|sugar|سكر|flour|دقيق|grain|حبوب/i,
  },
  "oils-vinegar": {
    keywords: /oil|زيت|olive|زيتون|vinegar|خل|ghee|سمن/i,
  },
  "herbs-spices": { keywords: /spice|توابل|herb|أعشاب|salt|ملح|pepper|فلفل|cinnamon|قرفة/i },
  "nuts-seeds": {
    slugs: ["nuts-seeds"],
    keywords: /nut|مكسرات|almond|لوز|date|تمر|seed|بذور|walnut|جوز/i,
  },
  "cereals-packets": {
    keywords: /cereal|حبوب|oat|شوفان|granola|breakfast|فطور|muesli/i,
  },
  drinks: { slugs: ["beverages"], keywords: /water|ماء|juice|عصير|drink|مشروب|cola|smoothie/i },
  "beauty-personal-care": {
    slugs: ["personal-care", "pharmacy"],
    keywords: /soap|صابون|shampoo|شامبو|skin|بشرة|tooth|أسنان|baby|طفل|cream|كريم/i,
  },
  "household-care": {
    slugs: ["household", "cleaning"],
    keywords: /detergent|منظف|cleaning|تنظيف|tissue|مناديل|bleach|مبيض|dish|أطباق|laundry|غسيل|trash|قمامة|bag|كيس|sponge|إسفنج|air freshener|معطر/i,
  },
};

/** A representative real search keyword per aisle — used to deep-link a
 * customer straight into a specific baqala's search box already typed in,
 * after they pick that baqala from the "available at these baqalas" banner. */
const CATEGORY_SEARCH_TERMS: Partial<
  Record<StoreCategoryTileId, { en: string; ar: string }>
> = {
  "dairy-eggs": { en: "milk", ar: "حليب" },
  "bakery-desserts": { en: "bread", ar: "خبز" },
  "chips-snacks": { en: "chips", ar: "شيبس" },
  "meat-fish": { en: "meat", ar: "لحم" },
  drinks: { en: "water", ar: "ماء" },
  "household-care": { en: "cleaning", ar: "تنظيف" },
};

export function getCategorySearchTerm(
  id: StoreCategoryTileId,
  locale: string
): string {
  const term = CATEGORY_SEARCH_TERMS[id];
  if (!term) return "";
  return locale === "ar" ? term.ar : term.en;
}

function productHaystack(p: MerchantProductRow): string {
  return `${p.name_en} ${p.name_ar} ${p.category_name ?? ""}`.toLowerCase();
}

export function productMatchesStoreTile(
  product: MerchantProductRow,
  tileId: StoreCategoryTileId,
  categorySlugById: Map<string, string>
): boolean {
  if (tileId === "new") return true;
  if (tileId === "offers") return Number(product.discount_percent ?? 0) > 0;

  const matcher = TILE_MATCHERS[tileId];
  if (product.category_id) {
    const slug = categorySlugById.get(product.category_id);
    if (slug && matcher.slugs?.includes(slug)) return true;
  }

  const hay = productHaystack(product);
  if (matcher.keywords?.test(hay)) return true;
  return false;
}

export function countProductsPerTile(
  products: MerchantProductRow[],
  categorySlugById: Map<string, string>
): Map<StoreCategoryTileId, number> {
  const counts = new Map<StoreCategoryTileId, number>();
  for (const tile of STORE_CATEGORY_TILES) {
    if (tile.id === "new") {
      counts.set(tile.id, products.length);
      continue;
    }
    if (tile.id === "offers") {
      counts.set(
        tile.id,
        products.filter((p) => Number(p.discount_percent ?? 0) > 0).length
      );
      continue;
    }
    counts.set(
      tile.id,
      products.filter((p) => productMatchesStoreTile(p, tile.id, categorySlugById)).length
    );
  }
  return counts;
}

/** Tiles with products + always-show navigational aisles (new, offers). */
export function resolveStoreCategoryTiles(
  products: MerchantProductRow[],
  categorySlugById: Map<string, string>
): StoreCategoryTile[] {
  const counts = countProductsPerTile(products, categorySlugById);
  const always = new Set<StoreCategoryTileId>(["new", "offers"]);

  return STORE_CATEGORY_TILES.filter((tile) => {
    if (always.has(tile.id)) return true;
    return (counts.get(tile.id) ?? 0) > 0;
  });
}

export function filterProductsByTile(
  products: MerchantProductRow[],
  tileId: StoreCategoryTileId,
  categorySlugById: Map<string, string>
): MerchantProductRow[] {
  return products.filter((p) => productMatchesStoreTile(p, tileId, categorySlugById));
}

export function storeCategoryHref(
  locale: string,
  merchantId: string,
  categoryId: StoreCategoryTileId,
  addressId?: string | null
): string {
  const base = `/${locale}/stores/${merchantId}/category/${categoryId}`;
  return addressId ? `${base}?addressId=${addressId}` : base;
}

export function withStoreCategoryHrefs(
  tiles: StoreCategoryTile[],
  locale: string,
  merchantId: string,
  addressId?: string | null
): StoreCategoryTileWithHref[] {
  return tiles.map((tile) => ({
    ...tile,
    href: storeCategoryHref(locale, merchantId, tile.id, addressId),
  }));
}
