export type CheckoutFingerprintItem = {
  productId: string;
  quantity: number;
};

export type CheckoutRequestIdentity = {
  merchantId: string;
  addressId: string;
  items: CheckoutFingerprintItem[];
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Canonical checkout identity for idempotency replay.
 *
 * Includes merchant, delivery address, and grouped product quantities.
 * Excludes price, fees, stock, names, and optional notes — those are either
 * server-authoritative or not part of order identity.
 *
 * Must stay in lockstep with public.checkout_request_fingerprint.
 */
export function checkoutRequestFingerprint(
  input: CheckoutRequestIdentity
): string {
  const merchant = input.merchantId.trim().toLowerCase();
  const address = input.addressId.trim().toLowerCase();
  const qtyByProduct = new Map<string, number>();

  for (const item of input.items) {
    const productId = item.productId.trim().toLowerCase();
    if (!UUID_RE.test(productId)) continue;
    const quantity = Number(item.quantity);
    if (!Number.isInteger(quantity) || quantity <= 0) continue;
    qtyByProduct.set(productId, (qtyByProduct.get(productId) ?? 0) + quantity);
  }

  const lines = [...qtyByProduct.entries()]
    .sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0))
    .map(([productId, quantity]) => `${productId}:${quantity}`);

  return `${merchant}|${address}|${lines.join(",")}`;
}

export function checkoutRequestsMatch(
  left: CheckoutRequestIdentity,
  right: CheckoutRequestIdentity
): boolean {
  return checkoutRequestFingerprint(left) === checkoutRequestFingerprint(right);
}

/**
 * Merchant-scoped idempotency key for a multi-baqala checkout attempt.
 * The database unique identity remains (customer_id, idempotency_key).
 * Fingerprint inside place_customer_order still binds that key to one
 * merchant + address + product/qty set.
 */
export function merchantGroupIdempotencyKey(
  attemptKey: string,
  merchantId: string
): string | null {
  const attempt = attemptKey.trim();
  const merchant = merchantId.trim().toLowerCase();
  if (!attempt || !UUID_RE.test(merchant)) return null;
  return `${attempt}:${merchant}`;
}
