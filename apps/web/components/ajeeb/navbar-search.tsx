"use client";

import { useEffect, useId, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { getSelectedAddressId } from "@/lib/selected-address";
import {
  addRecentSearch,
  clearRecentSearches,
  readRecentSearches,
  removeRecentSearch,
} from "@/lib/search/recent-searches";
import { TRENDING_SEARCHES } from "@/lib/search/trending";
import { useSuggestSearch } from "@/lib/search/use-suggest-search";
import { cn } from "@/lib/utils";
import { ClockIcon, CloseIcon, FireIcon, SearchIcon } from "./icons";
import { SearchHighlight } from "./search-highlight";

const fineHover =
  "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-lavender/70";
const fineHoverSolid =
  "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-lavender";

function storesHref(locale: string, opts: { q?: string }, addressId?: string | null) {
  const params = new URLSearchParams();
  if (addressId) params.set("addressId", addressId);
  if (opts.q) params.set("q", opts.q);
  const qs = params.toString();
  return `/${locale}/stores${qs ? `?${qs}` : ""}`;
}

export function NavbarSearch({
  locale,
  className,
}: {
  locale: string;
  className?: string;
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const panelId = useId();
  const rootRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [open, setOpen] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [highlight, setHighlight] = useState(-1);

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

  function resolveAddressId() {
    return searchParams.get("addressId") ?? getSelectedAddressId();
  }

  function optionId(index: number) {
    return `${panelId}-opt-${index}`;
  }

  useEffect(() => {
    setRecent(readRecentSearches());
  }, []);

  useEffect(() => {
    setQuery(searchParams.get("q") ?? "");
  }, [searchParams]);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false);
        setHighlight(-1);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  function go(searchQuery?: string) {
    const term = searchQuery?.trim();
    if (term) setRecent(addRecentSearch(term));
    setOpen(false);
    setHighlight(-1);
    router.push(storesHref(locale, term ? { q: term } : {}, resolveAddressId()));
  }

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const selected = highlight >= 0 ? suggestions[highlight] : null;
    go(selected?.query ?? trimmed);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      setHighlight(-1);
      inputRef.current?.blur();
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      const selected = highlight >= 0 ? suggestions[highlight] : null;
      go(selected?.query ?? trimmed);
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) setOpen(true);
      if (!suggestions.length) {
        setHighlight(-1);
        return;
      }
      if (e.key === "ArrowDown") {
        setHighlight((i) => (i < 0 ? 0 : (i + 1) % suggestions.length));
      } else {
        setHighlight((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
      }
    }
  }

  return (
    <form ref={rootRef} onSubmit={submitSearch} className={cn("relative min-w-0 flex-1", className)}>
      <div className="flex items-center gap-2 rounded-full border border-transparent bg-[#F4F1FA] px-4 py-2.5 transition-colors focus-within:border-ajeeb focus-within:bg-white">
        <SearchIcon className="h-4 w-4 shrink-0 text-ajeeb-muted" />
        <input
          ref={inputRef}
          type="search"
          name="q"
          value={query}
          role="combobox"
          aria-label={searchLabel}
          aria-expanded={open}
          aria-controls={panelId}
          aria-autocomplete="list"
          aria-activedescendant={open && highlight >= 0 ? optionId(highlight) : undefined}
          aria-busy={showLoading}
          autoComplete="off"
          enterKeyHint="search"
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setHighlight(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          className="w-full border-0 bg-transparent p-0 text-sm text-ajeeb-text outline-none placeholder:text-ajeeb-muted [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            aria-label={ar ? "مسح البحث" : "Clear search"}
            onClick={() => {
              setQuery("");
              setHighlight(-1);
              inputRef.current?.focus();
              if (searchParams.get("q") && pathname.includes("/stores")) {
                router.push(storesHref(locale, {}, resolveAddressId()));
              }
            }}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ajeeb-muted [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-lavender [@media(hover:hover)_and_(pointer:fine)]:hover:text-ajeeb"
          >
            <CloseIcon className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div
          id={panelId}
          role="listbox"
          aria-label={searchLabel}
          className="absolute inset-x-0 top-full z-[60] mt-2 overflow-hidden rounded-2xl border border-ajeeb-border bg-white shadow-xl motion-reduce:transition-none animate-fade-in-backdrop"
        >
          <div className="max-h-[min(70vh,440px)] overflow-y-auto">
            {isFiltering ? (
              <div>
                {showLoading ? (
                  <p className="border-b border-ajeeb-border px-3 py-2 text-xs font-semibold text-ajeeb-muted" role="status">
                    {ar ? "جاري البحث…" : "Searching…"}
                  </p>
                ) : null}

                {showError ? (
                  <div className="border-b border-ajeeb-border px-3 py-3" role="alert">
                    <p className="text-sm font-semibold text-ajeeb-text">
                      {ar ? "تعذر تحميل الاقتراحات." : "Couldn’t load suggestions."}
                    </p>
                    <button
                      type="button"
                      onClick={retry}
                      className="mt-2 min-h-11 rounded-full bg-ajeeb px-4 text-xs font-bold text-white [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-deep"
                    >
                      {ar ? "إعادة المحاولة" : "Try again"}
                    </button>
                  </div>
                ) : null}

                {refinements && !showError && (
                  <div className="border-b border-ajeeb-border px-3 py-3">
                    <p className="text-sm font-semibold text-ajeeb-text">{refinements.title}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {refinements.chips.map((chip) => (
                        <button
                          key={chip.query}
                          type="button"
                          onClick={() => go(chip.query)}
                          className={cn(
                            "rounded-full bg-gray-100 px-3 py-1.5 text-xs font-semibold text-ajeeb-text",
                            fineHoverSolid
                          )}
                        >
                          {chip.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <ul className="p-1.5">
                  {suggestions.map((row, index) => (
                    <li key={`${row.kind}:${row.label}`}>
                      <button
                        type="button"
                        id={optionId(index)}
                        role="option"
                        aria-selected={highlight === index}
                        onMouseEnter={() => {
                          if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
                            setHighlight(index);
                          }
                        }}
                        onClick={() => go(row.query)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-start",
                          highlight === index ? "bg-ajeeb-lavender" : fineHover
                        )}
                      >
                        <SearchIcon className="h-4 w-4 shrink-0 text-ajeeb-muted" />
                        <span className="min-w-0 flex-1 truncate text-sm text-ajeeb-text">
                          <SearchHighlight text={row.label} query={trimmed} />
                        </span>
                      </button>
                    </li>
                  ))}
                  {showEmpty && (
                    <li className="px-3 py-6 text-center text-sm font-medium text-ajeeb-muted">
                      {ar ? "لا توجد اقتراحات مطابقة" : "No matching suggestions"}
                    </li>
                  )}
                </ul>
              </div>
            ) : (
              <div className="space-y-4 p-3">
                {recent.length > 0 && (
                  <section aria-label={ar ? "عمليات البحث الأخيرة" : "Recent searches"}>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <h3 className="text-xs font-extrabold uppercase tracking-wide text-ajeeb-muted">
                        {ar ? "بحثت عنه مؤخراً" : "Recent searches"}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setRecent(clearRecentSearches())}
                        className="text-xs font-bold text-ajeeb [@media(hover:hover)_and_(pointer:fine)]:hover:underline"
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
                              className={cn(
                                "flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2 text-start",
                                fineHoverSolid
                              )}
                            >
                              <ClockIcon className="h-4 w-4 shrink-0 text-ajeeb-muted" />
                              <span className="truncate text-sm font-semibold text-ajeeb-text">{term}</span>
                            </button>
                            <button
                              type="button"
                              aria-label={ar ? `حذف ${term}` : `Remove ${term}`}
                              onClick={() => setRecent(removeRecentSearch(term))}
                              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ajeeb-muted [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-lavender [@media(hover:hover)_and_(pointer:fine)]:hover:text-ajeeb"
                            >
                              <CloseIcon className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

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
                          className={cn(
                            "inline-flex items-center gap-1.5 rounded-full border border-ajeeb-border bg-white px-3 py-1.5 text-sm font-semibold text-ajeeb-text",
                            "[@media(hover:hover)_and_(pointer:fine)]:hover:border-ajeeb",
                            fineHoverSolid
                          )}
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
        </div>
      )}
    </form>
  );
}
