import type { CartState } from "./types";
import { CART_STORAGE_KEY, LEGACY_CART_STORAGE_KEY } from "./types";
import { normalizeCart, pruneCart } from "./helpers";

export const CART_UPDATED_EVENT = "ajeeb:cart-updated";

export function readCart(): CartState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (raw) {
      return normalizeCart(JSON.parse(raw));
    }
    const legacy = localStorage.getItem(LEGACY_CART_STORAGE_KEY);
    if (!legacy) return null;
    const migrated = normalizeCart(JSON.parse(legacy));
    if (migrated) {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(migrated));
    }
    localStorage.removeItem(LEGACY_CART_STORAGE_KEY);
    return migrated;
  } catch {
    return null;
  }
}

export function writeCart(cart: CartState | null) {
  if (typeof window === "undefined") return;
  const next = pruneCart(cart);
  if (!next) {
    localStorage.removeItem(CART_STORAGE_KEY);
    localStorage.removeItem(LEGACY_CART_STORAGE_KEY);
  } else {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
  }
  window.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT));
}
