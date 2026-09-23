/**
 * Ajeeb homepage category carousel assets — `/images/ajeeb/categories-3d/`
 * Iconic 3D clay illustrations. Falls back to an empty tile if an image is missing.
 */
export type CategoryCarouselItem = {
  id: string;
  slug: string;
  name_en: string;
  name_ar: string;
  image?: string;
  emoji: string;
  pastel: string;
};

const AJEEB = "/images/ajeeb/categories-3d";

export const CATEGORY_IMAGE_BY_SLUG: Record<string, string> = {
  grocery: `${AJEEB}/category-baqala.png`,
  pharmacy: `${AJEEB}/category-pharmacy.png`,
  bakery: `${AJEEB}/category-bakery.png`,
  meat: `${AJEEB}/category-meat.png`,
  "nuts-seeds": `${AJEEB}/category-nuts.png`,
};

/** Premium carousel tiles (Instashop-style browse row). Frozen PNG order first. */
export const CATEGORY_CAROUSEL_ITEMS: CategoryCarouselItem[] = [
  {
    id: "baqala",
    slug: "grocery",
    name_en: "Grocery",
    name_ar: "بقالة",
    image: `${AJEEB}/category-baqala.png`,
    emoji: "🛒",
    pastel: "from-violet-50 to-purple-50",
  },
  {
    id: "fruits-vegetables",
    slug: "grocery",
    name_en: "Fruits & Veg",
    name_ar: "فواكه وخضار",
    image: `${AJEEB}/category-fruits-vegetables.png`,
    emoji: "🥬",
    pastel: "from-emerald-50 to-teal-50",
  },
  {
    id: "dairy",
    slug: "grocery",
    name_en: "Dairy",
    name_ar: "ألبان",
    image: `${AJEEB}/category-dairy.png`,
    emoji: "🥛",
    pastel: "from-sky-50 to-blue-50",
  },
  {
    id: "bakery",
    slug: "bakery",
    name_en: "Bakery",
    name_ar: "مخبوزات",
    image: `${AJEEB}/category-bakery.png`,
    emoji: "🥐",
    pastel: "from-amber-50 to-orange-50",
  },
  {
    id: "meat",
    slug: "meat",
    name_en: "Meat",
    name_ar: "لحوم",
    image: `${AJEEB}/category-meat.png`,
    emoji: "🥩",
    pastel: "from-rose-50 to-red-50",
  },
  {
    id: "water",
    slug: "grocery",
    name_en: "Water",
    name_ar: "مياه",
    image: `${AJEEB}/category-water.png`,
    emoji: "💧",
    pastel: "from-cyan-50 to-sky-50",
  },
  {
    id: "rice-cooking",
    slug: "grocery",
    name_en: "Rice & Cooking",
    name_ar: "أرز وطبخ",
    image: `${AJEEB}/category-rice-cooking.png`,
    emoji: "🍚",
    pastel: "from-amber-50 to-yellow-50",
  },
  {
    id: "tea-coffee",
    slug: "grocery",
    name_en: "Tea & Coffee",
    name_ar: "شاي وقهوة",
    image: `${AJEEB}/category-tea-coffee.png`,
    emoji: "☕",
    pastel: "from-orange-50 to-amber-50",
  },
  {
    id: "nuts",
    slug: "nuts-seeds",
    name_en: "Nuts & Seeds",
    name_ar: "مكسرات",
    image: `${AJEEB}/category-nuts.png`,
    emoji: "🥜",
    pastel: "from-orange-50 to-amber-50",
  },
  {
    id: "pharmacy",
    slug: "pharmacy",
    name_en: "Pharmacy",
    name_ar: "صيدلية",
    image: `${AJEEB}/category-pharmacy.png`,
    emoji: "💊",
    pastel: "from-sky-50 to-indigo-50",
  },
  {
    id: "cleaning",
    slug: "pharmacy",
    name_en: "Cleaning",
    name_ar: "منظفات",
    image: `${AJEEB}/category-cleaning.png`,
    emoji: "🧴",
    pastel: "from-slate-50 to-gray-50",
  },
  {
    id: "personal-care",
    slug: "pharmacy",
    name_en: "Personal Care",
    name_ar: "عناية شخصية",
    image: `${AJEEB}/category-personal-care.png`,
    emoji: "🧼",
    pastel: "from-pink-50 to-rose-50",
  },
];

export type SupabaseCategoryRow = {
  slug: string;
  name_ar: string;
  name_en: string;
};

/** One primary tile per Supabase slug — only that tile gets the DB label. */
const PRIMARY_TILE_BY_SLUG: Record<string, string> = {
  grocery: "baqala",
  pharmacy: "pharmacy",
  bakery: "bakery",
  meat: "meat",
  "nuts-seeds": "nuts",
};

/** Resolve carousel rows: keep each tile's unique image; Supabase names only on primary tiles. */
export function resolveCategoryCarouselItems(
  supabaseCategories: SupabaseCategoryRow[]
): CategoryCarouselItem[] {
  if (supabaseCategories.length === 0) {
    return CATEGORY_CAROUSEL_ITEMS;
  }

  const bySlug = new Map(supabaseCategories.map((c) => [c.slug, c]));

  return CATEGORY_CAROUSEL_ITEMS.map((item) => {
    const db = bySlug.get(item.slug);
    const isPrimary = PRIMARY_TILE_BY_SLUG[item.slug] === item.id;
    if (!db || !isPrimary) return item;
    return {
      ...item,
      name_en: db.name_en,
      name_ar: db.name_ar,
    };
  });
}

export function categoryImageForSlug(slug: string): string | undefined {
  return CATEGORY_IMAGE_BY_SLUG[slug];
}
