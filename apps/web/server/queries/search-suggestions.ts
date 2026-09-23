import { createClient } from "@/lib/supabase/server";

function escapeIlike(term: string) {
  return term.replace(/[%,]/g, " ").trim().slice(0, 40);
}

export type ProductNameSearchResult =
  | { ok: true; names: string[] }
  | { ok: false };

export async function searchProductNames(
  query: string,
  locale: string,
  limit = 8
): Promise<ProductNameSearchResult> {
  const escaped = escapeIlike(query);
  if (!escaped) return { ok: true, names: [] };

  const ar = locale === "ar";
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("product_master")
    .select("name_en, name_ar")
    .eq("is_active", true)
    .or(`name_en.ilike.%${escaped}%,name_ar.ilike.%${escaped}%`)
    .limit(limit);

  if (error) return { ok: false };

  const names: string[] = [];
  const seen = new Set<string>();
  for (const row of (data ?? []) as Array<{ name_en: string | null; name_ar: string | null }>) {
    const name = (ar ? row.name_ar || row.name_en : row.name_en || row.name_ar)?.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(name);
  }
  return { ok: true, names };
}
