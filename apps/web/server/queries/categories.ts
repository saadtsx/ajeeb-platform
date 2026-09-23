import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type ActiveCategory = {
  id: string;
  slug: string;
  name_ar: string;
  name_en: string;
};

/** Request-scoped dedupe — public categories; do not wrap in unstable_cache (createClient uses cookies). */
export const getActiveCategories = cache(async function getActiveCategories(): Promise<
  ActiveCategory[]
> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, slug, name_ar, name_en")
    .eq("is_active", true)
    .order("sort_order");

  if (error || !data) return [];
  return data as ActiveCategory[];
});

export async function getCategorySlugMap(): Promise<Record<string, string>> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("categories")
    .select("id, slug")
    .eq("is_active", true);

  const map: Record<string, string> = {};
  for (const row of (data ?? []) as Array<{ id: string; slug: string }>) {
    map[row.id] = row.slug;
  }
  return map;
}
