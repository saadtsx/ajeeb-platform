import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type ActiveShopType = {
  id: string;
  slug: string;
  name_ar: string;
  name_en: string;
};

export const getActiveShopTypes = cache(async function getActiveShopTypes(): Promise<
  ActiveShopType[]
> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("shop_types")
    .select("id, slug, name_ar, name_en")
    .eq("is_active", true)
    .order("sort_order");

  if (error || !data) return [];
  return data as ActiveShopType[];
});

export async function getShopTypeSlugMap(): Promise<Record<string, string>> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("shop_types")
    .select("id, slug")
    .eq("is_active", true);

  const map: Record<string, string> = {};
  for (const row of (data ?? []) as Array<{ id: string; slug: string }>) {
    map[row.id] = row.slug;
  }
  return map;
}
