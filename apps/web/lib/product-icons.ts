/**
 * Premium 3D product / category icons (Saudi baqala marketplace).
 * Served from /public/images/products/
 */
export const PRODUCT_ICONS = {
  water: "/images/products/product-water.png",
  snacks: "/images/products/product-snacks.png",
  bakery: "/images/products/product-bakery.png",
  riceCooking: "/images/products/product-rice-cooking.png",
  cleaning: "/images/products/product-cleaning.png",
  personalCare: "/images/products/product-personal-care.png",
  fruitsVegetables: "/images/products/product-fruits-vegetables.png",
  teaCoffee: "/images/products/product-tea-coffee.png",
  cannedDry: "/images/products/product-canned-dry.png",
  eggs: "/images/products/product-eggs.png",
  meat: "/images/products/product-meat.png",
  milk: "/images/products/milk.png",
} as const;

/** Instashop-style shop-by-category tiles (all 11 icons). */
export type ShopCategoryItem = {
  id: string;
  icon: string;
  name_en: string;
  name_ar: string;
  /** Supabase category filter when set. */
  categorySlug?: string;
};

export const SHOP_CATEGORY_ITEMS: ShopCategoryItem[] = [
  {
    id: "fruits-vegetables",
    icon: PRODUCT_ICONS.fruitsVegetables,
    name_en: "Fruits & Veg",
    name_ar: "فواكه وخضار",
    categorySlug: "grocery",
  },
  {
    id: "bakery",
    icon: PRODUCT_ICONS.bakery,
    name_en: "Bakery",
    name_ar: "مخبوزات",
    categorySlug: "bakery",
  },
  {
    id: "meat",
    icon: PRODUCT_ICONS.meat,
    name_en: "Meat",
    name_ar: "لحوم",
    categorySlug: "meat",
  },
  {
    id: "eggs",
    icon: PRODUCT_ICONS.eggs,
    name_en: "Eggs",
    name_ar: "بيض",
    categorySlug: "grocery",
  },
  {
    id: "rice-cooking",
    icon: PRODUCT_ICONS.riceCooking,
    name_en: "Rice & Cooking",
    name_ar: "أرز وطبخ",
    categorySlug: "grocery",
  },
  {
    id: "water",
    icon: PRODUCT_ICONS.water,
    name_en: "Water",
    name_ar: "مياه",
    categorySlug: "grocery",
  },
  {
    id: "tea-coffee",
    icon: PRODUCT_ICONS.teaCoffee,
    name_en: "Tea & Coffee",
    name_ar: "شاي وقهوة",
    categorySlug: "grocery",
  },
  {
    id: "snacks",
    icon: PRODUCT_ICONS.snacks,
    name_en: "Snacks",
    name_ar: "سناكات",
    categorySlug: "nuts-seeds",
  },
  {
    id: "canned-dry",
    icon: PRODUCT_ICONS.cannedDry,
    name_en: "Canned & Dry",
    name_ar: "معلبات وجاف",
    categorySlug: "grocery",
  },
  {
    id: "cleaning",
    icon: PRODUCT_ICONS.cleaning,
    name_en: "Cleaning",
    name_ar: "منظفات",
    categorySlug: "pharmacy",
  },
  {
    id: "personal-care",
    icon: PRODUCT_ICONS.personalCare,
    name_en: "Personal Care",
    name_ar: "عناية شخصية",
    categorySlug: "pharmacy",
  },
];

/** Maps Supabase category slugs to icon assets. */
export const CATEGORY_SLUG_ICONS: Record<string, string> = {
  grocery: PRODUCT_ICONS.riceCooking,
  bakery: PRODUCT_ICONS.bakery,
  meat: PRODUCT_ICONS.meat,
  "nuts-seeds": PRODUCT_ICONS.snacks,
  pharmacy: PRODUCT_ICONS.personalCare,
};

/** Fallback icons for catalog products when image_url is null. */
export function productIconForName(nameEn: string, nameAr: string): string | null {
  const hay = `${nameEn} ${nameAr}`.toLowerCase();
  if (/milk|حليب|لبن/i.test(hay)) return PRODUCT_ICONS.milk;
  if (/egg|بيض/i.test(hay)) return PRODUCT_ICONS.eggs;
  if (/bread|خبز|bakery|توست/i.test(hay)) return PRODUCT_ICONS.bakery;
  if (/rice|أرز|cooking|زيت|oil/i.test(hay)) return PRODUCT_ICONS.riceCooking;
  if (/meat|دجاج|chicken|لحم/i.test(hay)) return PRODUCT_ICONS.meat;
  if (/water|ماء|مياه/i.test(hay)) return PRODUCT_ICONS.water;
  if (/tea|شاي|coffee|قهوة/i.test(hay)) return PRODUCT_ICONS.teaCoffee;
  if (/fruit|فاكهة|vegetable|خضار/i.test(hay)) return PRODUCT_ICONS.fruitsVegetables;
  if (/snack|مكسرات|nut|تمر|date/i.test(hay)) return PRODUCT_ICONS.snacks;
  if (/clean|منظف/i.test(hay)) return PRODUCT_ICONS.cleaning;
  if (/soap|shampoo|عناية|care/i.test(hay)) return PRODUCT_ICONS.personalCare;
  if (/can|معلبات|dry|جاف/i.test(hay)) return PRODUCT_ICONS.cannedDry;
  return null;
}
