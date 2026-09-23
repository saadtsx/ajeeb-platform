const RECENT_SEARCHES_KEY = "ajeeb-recent-searches";
const MAX_RECENT = 8;

function canUseStorage() {
  return typeof window !== "undefined";
}

export function readRecentSearches(): string[] {
  if (!canUseStorage()) return [];
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  } catch {
    return [];
  }
}

export function addRecentSearch(term: string): string[] {
  const next = term.trim();
  if (!next || !canUseStorage()) return readRecentSearches();

  const existing = readRecentSearches().filter((item) => item.toLowerCase() !== next.toLowerCase());
  const updated = [next, ...existing].slice(0, MAX_RECENT);
  localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
  return updated;
}

export function removeRecentSearch(term: string): string[] {
  if (!canUseStorage()) return [];
  const updated = readRecentSearches().filter((item) => item.toLowerCase() !== term.trim().toLowerCase());
  localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
  return updated;
}

export function clearRecentSearches(): string[] {
  if (!canUseStorage()) return [];
  localStorage.removeItem(RECENT_SEARCHES_KEY);
  return [];
}
