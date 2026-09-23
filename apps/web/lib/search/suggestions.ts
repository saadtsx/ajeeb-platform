export type SuggestionKind = "product" | "recommendation";

export type SearchSuggestion = {
  label: string;
  query: string;
  kind: SuggestionKind;
};

export type SearchRefineChip = {
  label: string;
  query: string;
};

export type SearchRefinements = {
  title: string;
  chips: SearchRefineChip[];
};

export type SuggestSearchSuccess = {
  ok: true;
  suggestions: SearchSuggestion[];
  refinements: SearchRefinements | null;
};

export type SuggestSearchFailure = {
  ok: false;
  suggestions: [];
  refinements: null;
};

export type SuggestSearchResult = SuggestSearchSuccess | SuggestSearchFailure;

export const SUGGEST_SEARCH_FAILURE: SuggestSearchFailure = {
  ok: false,
  suggestions: [],
  refinements: null,
};

const SEARCH_RECOMMENDATIONS: Array<{ en: string; ar: string }> = [
  { en: "milk 1L", ar: "حليب 1 لتر" },
  { en: "fresh milk", ar: "حليب طازج" },
  { en: "full fat milk", ar: "حليب كامل الدسم" },
  { en: "low fat milk", ar: "حليب قليل الدسم" },
  { en: "milk under 10 sar", ar: "حليب أقل من 10 ريال" },
  { en: "eggs 12 pack", ar: "بيض 12 حبة" },
  { en: "fresh eggs", ar: "بيض طازج" },
  { en: "brown bread", ar: "خبز أسمر" },
  { en: "arabic bread", ar: "خبز عربي" },
  { en: "water 6 pack", ar: "ماء 6 عبوات" },
  { en: "drinking water", ar: "مياه شرب" },
  { en: "basmati rice 5kg", ar: "أرز بسمتي 5 كجم" },
  { en: "rice 5kg", ar: "أرز 5 كجم" },
  { en: "fresh chicken", ar: "دجاج طازج" },
  { en: "sukkari dates", ar: "تمر سكري" },
  { en: "fresh tomatoes", ar: "طماطم طازجة" },
  { en: "yogurt 1kg", ar: "زبادي 1 كجم" },
  { en: "arabic coffee", ar: "قهوة عربية" },
  { en: "labneh", ar: "لبنة" },
  { en: "olive oil", ar: "زيت زيتون" },
  { en: "orange juice", ar: "عصير برتقال" },
  { en: "cheddar cheese", ar: "جبن شيدر" },
];

const REFINEMENT_GROUPS: Array<{
  match: RegExp;
  title_en: string;
  title_ar: string;
  chips: Array<{ en: string; ar: string; query: string }>;
}> = [
  {
    match: /milk|حليب/i,
    title_en: "Milk by pack size",
    title_ar: "حليب حسب الحجم",
    chips: [
      { en: "500ml", ar: "500 مل", query: "milk 500ml" },
      { en: "1L", ar: "1 لتر", query: "milk 1L" },
      { en: "2L", ar: "2 لتر", query: "milk 2L" },
      { en: "Full fat", ar: "كامل الدسم", query: "full fat milk" },
      { en: "Low fat", ar: "قليل الدسم", query: "low fat milk" },
    ],
  },
  {
    match: /egg|بيض/i,
    title_en: "Eggs by pack",
    title_ar: "بيض حسب العبوة",
    chips: [
      { en: "6 pack", ar: "6 حبات", query: "eggs 6" },
      { en: "12 pack", ar: "12 حبة", query: "eggs 12" },
      { en: "30 pack", ar: "30 حبة", query: "eggs 30" },
    ],
  },
  {
    match: /bread|خبز/i,
    title_en: "Bread by type",
    title_ar: "خبز حسب النوع",
    chips: [
      { en: "White", ar: "أبيض", query: "white bread" },
      { en: "Brown", ar: "أسمر", query: "brown bread" },
      { en: "Arabic", ar: "عربي", query: "arabic bread" },
    ],
  },
  {
    match: /water|ماء|مياه/i,
    title_en: "Water by pack",
    title_ar: "مياه حسب العبوة",
    chips: [
      { en: "500ml", ar: "500 مل", query: "water 500ml" },
      { en: "1.5L", ar: "1.5 لتر", query: "water 1.5L" },
      { en: "6 pack", ar: "6 عبوات", query: "water 6 pack" },
    ],
  },
  {
    match: /rice|أرز/i,
    title_en: "Rice by pack size",
    title_ar: "أرز حسب الوزن",
    chips: [
      { en: "1kg", ar: "1 كجم", query: "rice 1kg" },
      { en: "5kg", ar: "5 كجم", query: "rice 5kg" },
      { en: "10kg", ar: "10 كجم", query: "rice 10kg" },
      { en: "Basmati", ar: "بسمتي", query: "basmati rice" },
    ],
  },
  {
    match: /chicken|دجاج/i,
    title_en: "Chicken by cut",
    title_ar: "دجاج حسب النوع",
    chips: [
      { en: "Whole", ar: "كامل", query: "whole chicken" },
      { en: "Breast", ar: "صدور", query: "chicken breast" },
      { en: "Fresh", ar: "طازج", query: "fresh chicken" },
    ],
  },
];

function normalize(value: string) {
  return value.trim().toLowerCase();
}

function phraseMatchesQuery(phrase: string, query: string) {
  const p = normalize(phrase);
  const q = normalize(query);
  if (!q) return false;
  if (p.startsWith(q) || p.includes(` ${q}`)) return true;
  return q.length >= 2 && p.includes(q);
}

export function getSearchRefinements(locale: string, query: string): SearchRefinements | null {
  const ar = locale === "ar";
  const group = REFINEMENT_GROUPS.find((item) => item.match.test(query));
  if (!group) return null;
  return {
    title: ar ? group.title_ar : group.title_en,
    chips: group.chips.map((chip) => ({
      label: ar ? chip.ar : chip.en,
      query: chip.query,
    })),
  };
}

export function buildSearchSuggestions({
  locale,
  query,
  productNames,
}: {
  locale: string;
  query: string;
  productNames: string[];
}): SuggestSearchSuccess {
  const ar = locale === "ar";
  const q = query.trim();
  const seen = new Set<string>();
  const suggestions: SearchSuggestion[] = [];

  function push(label: string, searchQuery: string, kind: SuggestionKind) {
    const key = normalize(label);
    if (!key || seen.has(key)) return;
    seen.add(key);
    suggestions.push({ label, query: searchQuery, kind });
  }

  for (const name of productNames) {
    if (phraseMatchesQuery(name, q)) push(name, name, "product");
  }

  for (const phrase of SEARCH_RECOMMENDATIONS) {
    const label = ar ? phrase.ar : phrase.en;
    if (phraseMatchesQuery(phrase.en, q) || phraseMatchesQuery(phrase.ar, q)) {
      push(label, phrase.en, "recommendation");
    }
  }

  return {
    ok: true,
    suggestions: suggestions.slice(0, 10),
    refinements: getSearchRefinements(locale, q),
  };
}
