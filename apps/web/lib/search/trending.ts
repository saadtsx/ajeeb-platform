export type TrendingSearch = {
  id: string;
  label_en: string;
  label_ar: string;
  query: string;
  categorySlug?: string;
  emoji: string;
};

/** Curated grocery trends — typical baqala staples in KSA. */
export const TRENDING_SEARCHES: TrendingSearch[] = [
  { id: "milk", label_en: "Fresh milk", label_ar: "حليب طازج", query: "milk", categorySlug: "grocery", emoji: "🥛" },
  { id: "eggs", label_en: "Eggs", label_ar: "بيض", query: "eggs", categorySlug: "grocery", emoji: "🥚" },
  { id: "bread", label_en: "Bread", label_ar: "خبز", query: "bread", categorySlug: "bakery", emoji: "🍞" },
  { id: "water", label_en: "Water", label_ar: "مياه", query: "water", categorySlug: "grocery", emoji: "💧" },
  { id: "rice", label_en: "Rice", label_ar: "أرز", query: "rice", categorySlug: "grocery", emoji: "🍚" },
  { id: "chicken", label_en: "Chicken", label_ar: "دجاج", query: "chicken", categorySlug: "meat", emoji: "🍗" },
  { id: "dates", label_en: "Dates", label_ar: "تمر", query: "dates", categorySlug: "grocery", emoji: "🌴" },
  { id: "bananas", label_en: "Bananas", label_ar: "موز", query: "bananas", categorySlug: "grocery", emoji: "🍌" },
  { id: "tomatoes", label_en: "Tomatoes", label_ar: "طماطم", query: "tomatoes", categorySlug: "grocery", emoji: "🍅" },
  { id: "yogurt", label_en: "Yogurt", label_ar: "زبادي", query: "yogurt", categorySlug: "grocery", emoji: "🥣" },
  { id: "coffee", label_en: "Coffee", label_ar: "قهوة", query: "coffee", categorySlug: "grocery", emoji: "☕" },
  { id: "labneh", label_en: "Labneh", label_ar: "لبنة", query: "labneh", categorySlug: "grocery", emoji: "🥛" },
];

export type { SearchableStore } from "./match";
export { productMatchesSearchQuery, storeMatchesSearchQuery } from "./match";

function trendingLabels(item: TrendingSearch): string[] {
  return [item.query, item.label_en, item.label_ar].map((s) => s.toLowerCase());
}

export function trendingMatchesQuery(item: TrendingSearch, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return trendingLabels(item).some((label) => label.includes(q) || (q.length >= 3 && q.includes(label)));
}
