"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CloseIcon, SearchIcon } from "@/components/ajeeb/icons";
import { MobileSearchMode } from "@/components/ajeeb/mobile-search-mode";

/**
 * Mobile /stores refine. Uses the existing `q=` contract.
 * Desktop refine stays in header NavbarSearch (md+).
 * Mounted outside StoresFeed Suspense so the query stays visible while results load.
 */
export function StoresSearchRefine({
  locale,
  initialQuery = "",
}: {
  locale: string;
  initialQuery?: string;
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const searchParams = useSearchParams();
  const qParam = searchParams.get("q") ?? initialQuery;
  const [query, setQuery] = useState(qParam);
  const [modeOpen, setModeOpen] = useState(false);

  useEffect(() => {
    setQuery(qParam);
  }, [qParam]);

  function hrefForQuery(nextQuery: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    const term = nextQuery?.trim() ?? "";
    if (term) params.set("q", term);
    else params.delete("q");
    const qs = params.toString();
    return `/${locale}/stores${qs ? `?${qs}` : ""}`;
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fromDom = String(new FormData(e.currentTarget).get("q") ?? query);
    router.push(hrefForQuery(fromDom));
  }

  const label = ar ? "البحث عن المنتجات والبقالات" : "Search products and super markets";
  const placeholder = ar ? "ابحث عن البقالات والمنتجات" : "Search super markets and products";
  const clearHref = hrefForQuery(null);

  return (
    <div
      data-ajeeb-search="stores-refine"
      className="flex min-h-12 w-full items-center gap-2 rounded-full border border-ajeeb-border bg-white px-2 py-1.5 shadow-[0_6px_18px_rgba(45,17,84,0.06)] focus-within:border-ajeeb/40 focus-within:ring-2 focus-within:ring-ajeeb/10"
    >
      <form onSubmit={submit} className="flex min-w-0 flex-1 items-center gap-2">
        <button
          type="button"
          aria-label={label}
          aria-expanded={modeOpen}
          aria-haspopup="dialog"
          onClick={() => setModeOpen(true)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ajeeb [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-lavender"
        >
          <SearchIcon className="h-5 w-5" />
        </button>
        <input
          type="search"
          name="q"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setModeOpen(true)}
          onPointerDown={(e) => {
            if (modeOpen) return;
            e.preventDefault();
            setModeOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            router.push(hrefForQuery(e.currentTarget.value));
          }}
          placeholder={placeholder}
          aria-label={label}
          enterKeyHint="search"
          autoComplete="off"
          className="min-w-0 flex-1 border-0 bg-transparent p-0 text-sm text-ajeeb-text outline-none placeholder:text-ajeeb-muted [&::-webkit-search-cancel-button]:hidden"
        />
      </form>
      {query ? (
        <a
          href={clearHref}
          aria-label={ar ? "مسح البحث" : "Clear search"}
          onClick={(e) => {
            e.preventDefault();
            window.location.assign(clearHref);
          }}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ajeeb-muted [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-lavender [@media(hover:hover)_and_(pointer:fine)]:hover:text-ajeeb"
        >
          <CloseIcon className="h-4 w-4" />
        </a>
      ) : null}
      {modeOpen ? (
        <MobileSearchMode
          locale={locale}
          initialQuery={query}
          onClose={() => setModeOpen(false)}
          onSubmit={(term) => {
            window.location.assign(hrefForQuery(term || null));
          }}
        />
      ) : null}
    </div>
  );
}
