const SHOP_TYPES = "/images/ajeeb/shop-types";

export type ShopTypeRow = {
  slug: string;
  name_ar: string;
  name_en: string;
};

export type ShopTypeCarouselItem = {
  id: string;
  slug: string;
  name_en: string;
  name_ar: string;
  image: string;
  /** Photo tiles fill the circle; icon tiles keep padding on lavender. */
  imageStyle: "photo" | "icon";
  emoji: string;
};

/** Visual tiles for homepage / stores browse — Instashop-style shop types. */
export const SHOP_TYPE_CAROUSEL_ITEMS: ShopTypeCarouselItem[] = [
  {
    id: "supermarkets",
    slug: "supermarkets",
    name_en: "Supermarkets",
    name_ar: "سوبرماركت",
    image: `${SHOP_TYPES}/supermarkets.png`,
    imageStyle: "icon",
    emoji: "🛒",
  },
  {
    id: "pharmacies",
    slug: "pharmacies",
    name_en: "Pharmacies",
    name_ar: "صيدليات",
    image: `${SHOP_TYPES}/pharmacies.png`,
    imageStyle: "icon",
    emoji: "💊",
  },
  {
    id: "bakeries-cakes",
    slug: "bakeries-cakes",
    name_en: "Bakeries & Cakes",
    name_ar: "مخابز وحلويات",
    image: `${SHOP_TYPES}/bakeries-cakes.png`,
    imageStyle: "icon",
    emoji: "🥐",
  },
  {
    id: "back-to-school",
    slug: "back-to-school",
    name_en: "Back to School",
    name_ar: "العودة للمدرسة",
    image: `${SHOP_TYPES}/back-to-school.jpg`,
    imageStyle: "photo",
    emoji: "🎒",
  },
  {
    id: "pet-shops",
    slug: "pet-shops",
    name_en: "Pet Shops",
    name_ar: "محلات الحيوانات",
    image: `${SHOP_TYPES}/pet-shops.jpg`,
    imageStyle: "photo",
    emoji: "🐾",
  },
  {
    id: "home-living",
    slug: "home-living",
    name_en: "Home & Living",
    name_ar: "المنزل والمعيشة",
    image: `${SHOP_TYPES}/home-living.png`,
    imageStyle: "photo",
    emoji: "🏠",
  },
  {
    id: "butchery-seafood",
    slug: "butchery-seafood",
    name_en: "Butchery & Seafood",
    name_ar: "ملحمة ومأكولات بحرية",
    image: `${SHOP_TYPES}/butchery-seafood.png`,
    imageStyle: "photo",
    emoji: "🥩",
  },
  {
    id: "toys-baby-care",
    slug: "toys-baby-care",
    name_en: "Toys & Baby Care",
    name_ar: "ألعاب ومستلزمات أطفال",
    image: `${SHOP_TYPES}/toys-baby-care.png`,
    imageStyle: "photo",
    emoji: "🧸",
  },
  {
    id: "specialty",
    slug: "specialty",
    name_en: "Specialty",
    name_ar: "متاجر متخصصة",
    image: `${SHOP_TYPES}/specialty.png`,
    imageStyle: "photo",
    emoji: "⭐",
  },
  {
    id: "stationery-party",
    slug: "stationery-party",
    name_en: "Stationery & Party Supplies",
    name_ar: "قرطاسية ومستلزمات حفلات",
    image: `${SHOP_TYPES}/stationery-party.jpg`,
    imageStyle: "photo",
    emoji: "✏️",
  },
  {
    id: "flower-shops",
    slug: "flower-shops",
    name_en: "Flower Shops",
    name_ar: "محلات الزهور",
    image: `${SHOP_TYPES}/flower-shops.jpg`,
    imageStyle: "photo",
    emoji: "💐",
  },
  {
    id: "electronics",
    slug: "electronics",
    name_en: "Electronics",
    name_ar: "إلكترونيات",
    image: `${SHOP_TYPES}/electronics.jpg`,
    imageStyle: "photo",
    emoji: "📱",
  },
  {
    id: "restaurants",
    slug: "restaurants",
    name_en: "Restaurants",
    name_ar: "مطاعم",
    image: `${SHOP_TYPES}/restaurants.jpg`,
    imageStyle: "photo",
    emoji: "🍔",
  },
  {
    id: "giving-back",
    slug: "giving-back",
    name_en: "Giving Back",
    name_ar: "عطاء خيري",
    image: `${SHOP_TYPES}/giving-back.jpg`,
    imageStyle: "photo",
    emoji: "💛",
  },
  {
    id: "fruits-vegetables",
    slug: "fruits-vegetables",
    name_en: "Fruits & Vegetables",
    name_ar: "فواكه وخضار",
    image: `${SHOP_TYPES}/fruits-vegetables.png`,
    imageStyle: "icon",
    emoji: "🥬",
  },
  {
    id: "cosmetics-beauty",
    slug: "cosmetics-beauty",
    name_en: "Cosmetics & Beauty",
    name_ar: "تجميل وعناية",
    image: `${SHOP_TYPES}/cosmetics-beauty.png`,
    imageStyle: "photo",
    emoji: "💄",
  },
  {
    id: "perfumes",
    slug: "perfumes",
    name_en: "Perfumes",
    name_ar: "عطور",
    image: `${SHOP_TYPES}/perfumes.jpg`,
    imageStyle: "photo",
    emoji: "🌸",
  },
  {
    id: "organic-shops",
    slug: "organic-shops",
    name_en: "Organic Shops",
    name_ar: "منتجات عضوية",
    image: `${SHOP_TYPES}/organic-shops.png`,
    imageStyle: "photo",
    emoji: "🌿",
  },
  {
    id: "water",
    slug: "water",
    name_en: "Water",
    name_ar: "مياه",
    image: `${SHOP_TYPES}/water.png`,
    imageStyle: "icon",
    emoji: "💧",
  },
  {
    id: "fitness-nutrition",
    slug: "fitness-nutrition",
    name_en: "Fitness Nutrition",
    name_ar: "تغذية رياضية",
    image: `${SHOP_TYPES}/fitness-nutrition.png`,
    imageStyle: "photo",
    emoji: "💪",
  },
];

export function resolveShopTypeCarouselItems(
  dbShopTypes: ShopTypeRow[]
): ShopTypeCarouselItem[] {
  if (dbShopTypes.length === 0) return SHOP_TYPE_CAROUSEL_ITEMS;

  const bySlug = new Map(dbShopTypes.map((row) => [row.slug, row]));
  const orderedSlugs = dbShopTypes.map((row) => row.slug);

  return orderedSlugs
    .map((slug) => {
      const staticItem = SHOP_TYPE_CAROUSEL_ITEMS.find((item) => item.slug === slug);
      const db = bySlug.get(slug);
      if (!staticItem || !db) return null;
      return {
        ...staticItem,
        name_en: db.name_en,
        name_ar: db.name_ar,
      };
    })
    .filter((item): item is ShopTypeCarouselItem => item != null);
}
