export function storeMatchesShopType(
  store: {
    shop_type_slugs?: string[] | null;
    category_slug?: string | null;
    category_slugs?: string[] | null;
  },
  shopTypeSlug: string
): boolean {
  if (!shopTypeSlug) return true;
  if (store.shop_type_slugs?.includes(shopTypeSlug)) return true;

  const legacyMap: Record<string, string> = {
    grocery: "supermarkets",
    pharmacy: "pharmacies",
    bakery: "bakeries-cakes",
    meat: "butchery-seafood",
    "nuts-seeds": "specialty",
  };

  if (store.category_slugs?.some((slug) => legacyMap[slug] === shopTypeSlug)) {
    return true;
  }
  if (store.category_slug && legacyMap[store.category_slug] === shopTypeSlug) {
    return true;
  }

  return false;
}
