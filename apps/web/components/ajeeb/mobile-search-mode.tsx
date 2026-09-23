"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  addRecentSearch,
  clearRecentSearches,
  readRecentSearches,
  removeRecentSearch,
} from "@/lib/search/recent-searches";
import { TRENDING_SEARCHES } from "@/lib/search/trending";
import { useSuggestSearch } from "@/lib/search/use-suggest-search";
import { ChevronIcon, ClockIcon, CloseIcon, FireIcon, SearchIcon } from "./icons";
import { SearchHighlight } from "./search-highlight";

/**
 * Mobile search mode. Uses suggestSearchAction — not NavbarSearch.
 * Desktop predictive search stays in navbar-search.tsx (md+ only).
 */
export function MobileSearchMode({
  locale,
  initialQuery = "",
  onClose,
  onSubmit,
}: {
  locale: string;
  initialQuery?: string;
  onClose: () => void;
  onSubmit: (query: string) => void;
}) {
  const ar = locale === "ar";
  const inputRef = useRef<HTMLInputElement>(null);
  const labelId = useId();
  const [query, setQuery] = useState(initialQuery);
  const [recent, setRecent] = useState<string[]>([]);
  const [mounted, setMounted] = useState(false);

  const {
    trimmed,
    isFiltering,
    suggestions,
    refinements,
    showLoading,
    showError,
    showEmpty,
    retry,
  } = useSuggestSearch(locale, query);

  const searchLabel = ar ? "البحث عن المنتجات والبقالات" : "Search products and super markets";
  const placeholder = ar ? "ابحث عن البقالات والمنتجات" : "Search super markets and products";

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setRecent(readRecentSearches());
  }, []);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const id = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(id);
  }, [mounted]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  function readQuery() {
    return (inputRef.current?.value ?? query).trim();
  }

  function go(term: string) {
    const next = term.trim();
    if (next) setRecent(addRecentSearch(next));
    onSubmit(next);
    window.setTimeout(onClose, 0);
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    go(readQuery());
  }

  if (!mounted) return null;

  return createPortal(
    <div
      data-ajeeb-search="mobile-mode"
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelId}
      className="fixed inset-0 z-[80] flex flex-col bg-white pt-[env(safe-area-inset-top,0px)] motion-reduce:transition-none animate-fade-in-backdrop"
    >
      <h2 id={labelId} className="sr-only">
        {searchLabel}
      </h2>
      <div className="flex items-center gap-1 border-b border-ajeeb-border px-2 py-2">
        <button
          type="button"
          aria-label={ar ? "إغلاق البحث" : "Close search"}
          onClick={onClose}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ajeeb-text"
        >
          <ChevronIcon className="h-5 w-5 rotate-180 rtl:rotate-0" />
        </button>
        <form onSubmit={submit} className="flex min-w-0 flex-1 items-center gap-1">
          <input
            ref={inputRef}
            type="search"
            name="q"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            aria-label={searchLabel}
            enterKeyHint="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            className="min-h-11 min-w-0 flex-1 border-0 bg-transparent px-1 text-base text-ajeeb-text outline-none placeholder:text-ajeeb-muted [&::-webkit-search-cancel-button]:hidden"
          />
          {query ? (
            <button
              type="button"
              aria-label={ar ? "مسح البحث" : "Clear search"}
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ajeeb-muted"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          ) : null}
          <button
            type="submit"
            aria-label={searchLabel}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ajeeb"
          >
            <SearchIcon className="h-5 w-5" />
          </button>
        </form>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom,0px)]">
        {isFiltering ? (
          <div>
            {showLoading ? (
              <p className="border-b border-ajeeb-border px-4 py-3 text-xs font-semibold text-ajeeb-muted" role="status">
                {ar ? "جاري البحث…" : "Searching…"}
              </p>
            ) : null}

            {showError ? (
              <div className="border-b border-ajeeb-border px-4 py-4" role="alert">
                <p className="text-sm font-semibold text-ajeeb-text">
                  {ar ? "تعذر تحميل الاقتراحات." : "Couldn’t load suggestions."}
                </p>
                <p className="mt-1 text-sm text-ajeeb-muted">
                  {ar ? "تحقق من الاتصال ثم أعد المحاولة." : "Check your connection, then try again."}
                </p>
                <button
                  type="button"
                  onClick={retry}
                  className="mt-3 inline-flex min-h-11 items-center rounded-full bg-ajeeb px-4 text-sm font-bold text-white"
                >
                  {ar ? "إعادة المحاولة" : "Try again"}
                </button>
              </div>
            ) : null}

            {refinements && !showError ? (
              <div className="border-b border-ajeeb-border px-4 py-3">
                <p className="text-sm font-semibold text-ajeeb-text">{refinements.title}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {refinements.chips.map((chip) => (
                    <button
                      key={chip.query}
                      type="button"
                      onClick={() => go(chip.query)}
                      className="min-h-11 rounded-full bg-gray-100 px-3 text-xs font-semibold text-ajeeb-text"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <ul data-ajeeb-search="suggestions" className="p-2">
              {suggestions.map((row) => (
                <li key={`${row.kind}:${row.label}`}>
                  <button
                    type="button"
                    onClick={() => go(row.query)}
                    className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start"
                  >
                    <SearchIcon className="h-4 w-4 shrink-0 text-ajeeb-muted" />
                    <span className="min-w-0 flex-1 truncate text-sm text-ajeeb-text">
                      <SearchHighlight text={row.label} query={trimmed} />
                    </span>
                  </button>
                </li>
              ))}
              {showEmpty ? (
                <li className="px-3 py-8 text-center">
                  <p className="text-sm font-semibold text-ajeeb-text">
                    {ar ? "لا توجد اقتراحات مطابقة" : "No matching suggestions"}
                  </p>
                  <p className="mt-1 text-sm text-ajeeb-muted">
                    {ar
                      ? "ابحث لعرض المنتجات والبقالات القريبة."
                      : "Search to see nearby products and super markets."}
                  </p>
                  <button
                    type="button"
                    onClick={() => go(trimmed)}
                    className="mt-3 inline-flex min-h-11 items-center rounded-full bg-ajeeb px-4 text-sm font-bold text-white"
                  >
                    {ar ? `البحث عن "${trimmed}"` : `Search “${trimmed}”`}
                  </button>
                </li>
              ) : null}
            </ul>
          </div>
        ) : (
          <div className="space-y-6 p-4">
            <p className="text-sm font-medium text-ajeeb-muted">
              {ar ? "ابحث في المخزون القريب منك." : "Search nearby inventory."}
            </p>

            {recent.length > 0 ? (
              <section aria-label={ar ? "عمليات البحث الأخيرة" : "Recent searches"}>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold uppercase tracking-wide text-ajeeb-muted">
                    {ar ? "بحثت عنه مؤخراً" : "Recent searches"}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setRecent(clearRecentSearches())}
                    className="min-h-11 text-xs font-bold text-ajeeb"
                  >
                    {ar ? "مسح" : "Clear"}
                  </button>
                </div>
                <ul className="space-y-0.5">
                  {recent.map((term) => (
                    <li key={term}>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => go(term)}
                          className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-xl px-2 text-start"
                        >
                          <ClockIcon className="h-4 w-4 shrink-0 text-ajeeb-muted" />
                          <span className="truncate text-sm font-semibold text-ajeeb-text">{term}</span>
                        </button>
                        <button
                          type="button"
                          aria-label={ar ? `حذف ${term}` : `Remove ${term}`}
                          onClick={() => setRecent(removeRecentSearch(term))}
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ajeeb-muted"
                        >
                          <CloseIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section aria-label={ar ? "الأكثر رواجاً" : "Trending searches"}>
              <div className="mb-2 flex items-center gap-1.5">
                <FireIcon className="h-3.5 w-3.5 text-orange-500" />
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-ajeeb-muted">
                  {ar ? "الأكثر رواجاً الآن" : "Trending now"}
                </h3>
              </div>
              <div className="flex flex-wrap gap-2">
                {TRENDING_SEARCHES.map((item) => {
                  const label = ar ? item.label_ar : item.label_en;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => go(item.query)}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-ajeeb-border bg-white px-3 text-sm font-semibold text-ajeeb-text"
                    >
                      <span aria-hidden>{item.emoji}</span>
                      {label}
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
