import type { ActiveCategory } from "@/server/queries/categories";

export function categoryLabelsForIds(
  categories: ActiveCategory[],
  ids: string[],
  locale: string
): string[] {
  const ar = locale === "ar";
  return ids
    .map((id) => categories.find((c) => c.id === id))
    .filter(Boolean)
    .map((c) => (ar ? c!.name_ar : c!.name_en));
}
