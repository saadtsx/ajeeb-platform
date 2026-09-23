"use server";

import {
  buildSearchSuggestions,
  SUGGEST_SEARCH_FAILURE,
  type SuggestSearchResult,
} from "@/lib/search/suggestions";
import { searchProductNames } from "@/server/queries/search-suggestions";

export async function suggestSearchAction(
  locale: string,
  query: string
): Promise<SuggestSearchResult> {
  const q = query.trim();
  if (!q) return { ok: true, suggestions: [], refinements: null };

  try {
    const found = await searchProductNames(q, locale, 8);
    if (!found.ok) return SUGGEST_SEARCH_FAILURE;
    return buildSearchSuggestions({ locale, query: q, productNames: found.names });
  } catch {
    return SUGGEST_SEARCH_FAILURE;
  }
}
