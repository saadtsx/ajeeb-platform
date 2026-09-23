export function storeMatchesCategory(
  store: {
    category_slug?: string | null;
    category_slugs?: string[] | null;
  },
  categorySlug: string
): boolean {
  if (!categorySlug) return true;
  if (store.category_slugs?.includes(categorySlug)) return true;
  return store.category_slug === categorySlug;
}
