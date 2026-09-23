/**
 * Typed grocery search matching.
 *
 * The customer query is the source of truth. Trending / recommendation copy
 * must never expand a query into extra tokens (e.g. "milk" → "fresh").
 */

export type SearchableProduct = {
  name_en: string;
  name_ar: string;
  display_name?: string;
  unit?: string | null;
  sku?: string | null;
  category_name?: string | null;
};

export type SearchableStore = {
  business_name: string;
  business_name_ar?: string | null;
  category_slug?: string | null;
  category_slugs?: string[] | null;
  category_name_en?: string | null;
  category_name_ar?: string | null;
  city: string;
};

const GRAMMAR_STOPWORDS = new Set([
  "the",
  "a",
  "an",
  "of",
  "and",
  "or",
  "for",
  "to",
  "in",
  "with",
  "من",
  "في",
  "على",
  "و",
]);

export function normalizeSearchText(value: string): string {
  let text = value.normalize("NFKC").toLowerCase();
  text = text.replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");
  text = text.replace(/[\u064B-\u065F]/g, "");
  text = text.replace(/(\d+)\s*(?:l|ltr|liter|litre|لتر)\b/gi, "$1l");
  text = text.replace(/(\d+)\s*(?:ml|milliliter|millilitre|مل)\b/gi, "$1ml");
  text = text.replace(/(\d+)\s*(?:kg|kgs|kilogram|كجم|كغ)\b/gi, "$1kg");
  text = text.replace(/(\d+)\s*(?:g|gram|grams|جم|غ)\b/gi, "$1g");
  text = text.replace(/[^\p{L}\p{N}]+/gu, " ");
  return text.trim().replace(/\s+/g, " ");
}

export function searchTokens(value: string): string[] {
  return normalizeSearchText(value)
    .split(" ")
    .map((token) => token.trim())
    .filter((token) => token.length >= 2 && !GRAMMAR_STOPWORDS.has(token));
}

function hayTokens(product: SearchableProduct): string[] {
  return searchTokens(
    [
      product.name_en,
      product.name_ar,
      product.display_name ?? "",
      product.unit ?? "",
      product.sku ?? "",
    ].join(" ")
  );
}

function categoryTokens(product: SearchableProduct): string[] {
  return searchTokens(product.category_name ?? "");
}

function tokenSatisfied(hay: string[], queryToken: string): boolean {
  return hay.some(
    (item) => item === queryToken || (queryToken.length >= 3 && item.startsWith(queryToken))
  );
}

function allTokensMatch(hay: string[], query: string[]): boolean {
  return query.length > 0 && query.every((token) => tokenSatisfied(hay, token));
}

function relevanceRank(nameHay: string, query: string, tokens: string[]): number {
  const normalizedQuery = normalizeSearchText(query);
  if (nameHay === normalizedQuery) return 0;
  if (nameHay.startsWith(normalizedQuery)) return 1;
  if (normalizedQuery && nameHay.includes(normalizedQuery)) return 2;
  if (tokens[0] && nameHay.startsWith(tokens[0])) return 3;
  return 4;
}

export function productSearchRank(product: SearchableProduct, query: string): number {
  const nameHay = normalizeSearchText(
    [product.name_en, product.name_ar, product.display_name ?? ""].join(" ")
  );
  return relevanceRank(nameHay, query, searchTokens(query));
}

export function productMatchesSearchQuery(
  product: SearchableProduct,
  query: string
): boolean {
  const tokens = searchTokens(query);
  if (!tokens.length) return false;

  const names = hayTokens(product);
  if (allTokensMatch(names, tokens)) return true;

  const phrase = normalizeSearchText(query);
  const nameHay = names.join(" ");
  if (phrase.length >= 3 && nameHay.includes(phrase)) return true;

  // Category is an identity match only (query "dairy"), never a broadening
  // synonym for grocery staples such as milk.
  if (tokens.length === 1 && tokenSatisfied(categoryTokens(product), tokens[0])) {
    return true;
  }

  return false;
}

export function storeMatchesSearchQuery(store: SearchableStore, query: string): boolean {
  const tokens = searchTokens(query);
  if (!tokens.length) return false;

  const identity = searchTokens(
    [store.business_name, store.business_name_ar ?? "", store.city].join(" ")
  );
  if (allTokensMatch(identity, tokens)) return true;

  const identityHay = identity.join(" ");
  const phrase = normalizeSearchText(query);
  if (phrase.length >= 3 && identityHay.includes(phrase)) return true;

  if (tokens.length === 1) {
    const category = searchTokens(
      [
        store.category_slug ?? "",
        ...(store.category_slugs ?? []),
        store.category_name_en ?? "",
        store.category_name_ar ?? "",
      ].join(" ")
    );
    if (tokenSatisfied(category, tokens[0])) return true;
  }

  return false;
}
