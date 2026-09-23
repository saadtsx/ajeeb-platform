"use client";

import { useEffect, useMemo, useState } from "react";
import {
  buildSearchSuggestions,
  type SearchRefinements,
  type SearchSuggestion,
} from "@/lib/search/suggestions";
import { suggestSearchAction } from "@/server/actions/search";

export type SuggestStatus = "idle" | "loading" | "ready" | "error";

/**
 * Shared live-suggest pipeline for desktop NavbarSearch and mobile search mode.
 * Preserves 180ms debounce, ranking, and result limits.
 */
export function useSuggestSearch(locale: string, query: string) {
  const trimmed = query.trim();
  const isFiltering = trimmed.length > 0;

  const [liveProducts, setLiveProducts] = useState<string[]>([]);
  const [liveFor, setLiveFor] = useState("");
  const [status, setStatus] = useState<SuggestStatus>("idle");
  const [retryNonce, setRetryNonce] = useState(0);

  const instant = useMemo(
    () => buildSearchSuggestions({ locale, query: trimmed, productNames: [] }),
    [locale, trimmed]
  );

  const live = useMemo(
    () =>
      liveFor === trimmed
        ? buildSearchSuggestions({ locale, query: trimmed, productNames: liveProducts })
        : instant,
    [instant, liveFor, liveProducts, locale, trimmed]
  );

  useEffect(() => {
    if (!trimmed) {
      setLiveProducts([]);
      setLiveFor("");
      setStatus("idle");
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setStatus("loading");
      try {
        const result = await suggestSearchAction(locale, trimmed);
        if (cancelled) return;
        if (!result.ok) {
          setStatus("error");
          return;
        }
        setLiveProducts(
          result.suggestions.filter((row) => row.kind === "product").map((row) => row.label)
        );
        setLiveFor(trimmed);
        setStatus("ready");
      } catch {
        if (!cancelled) setStatus("error");
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [locale, trimmed, retryNonce]);

  const refinements: SearchRefinements | null = isFiltering ? live.refinements : null;
  const suggestions: SearchSuggestion[] = isFiltering ? live.suggestions : [];
  const showError = isFiltering && status === "error";
  const showLoading = isFiltering && status === "loading";
  const showEmpty =
    isFiltering &&
    status === "ready" &&
    liveFor === trimmed &&
    suggestions.length === 0 &&
    !showError;

  return {
    trimmed,
    isFiltering,
    suggestions,
    refinements,
    showLoading,
    showError,
    showEmpty,
    retry: () => setRetryNonce((n) => n + 1),
  };
}
