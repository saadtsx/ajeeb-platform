const CHECKOUT_IDEMPOTENCY_KEY = "ajeeb_checkout_idempotency";

/** UUID for browsers that lack `crypto.randomUUID` (older WebViews / non-secure contexts). */
function createIdempotencyKey(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === "function") {
    return c.randomUUID();
  }
  if (c && typeof c.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    c.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return `checkout-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/** Stable key for the current checkout attempt (survives refresh until success). */
export function getCheckoutIdempotencyKey(): string {
  if (typeof window === "undefined") return "";
  const existing = sessionStorage.getItem(CHECKOUT_IDEMPOTENCY_KEY);
  if (existing) return existing;
  const key = createIdempotencyKey();
  sessionStorage.setItem(CHECKOUT_IDEMPOTENCY_KEY, key);
  return key;
}

export function clearCheckoutIdempotencyKey(): void {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(CHECKOUT_IDEMPOTENCY_KEY);
}
