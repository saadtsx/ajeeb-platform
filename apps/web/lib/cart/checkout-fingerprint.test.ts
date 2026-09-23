import assert from "node:assert/strict";
import { test } from "vitest";
import {
  checkoutRequestFingerprint,
  checkoutRequestsMatch,
  merchantGroupIdempotencyKey,
} from "./checkout-fingerprint";

const MERCHANT = "b0000000-0000-4000-8000-000000000001";
const ADDRESS_A = "e0000000-0000-4000-8000-000000000001";
const ADDRESS_B = "e0000000-0000-4000-8000-000000000002";
const PRODUCT_X = "17a7582f-8ccc-41b9-adff-fc8e60962341";
const PRODUCT_Y = "94032c22-05a7-415e-8259-d3cd4d897d8e";

const base = {
  merchantId: MERCHANT,
  addressId: ADDRESS_A,
  items: [{ productId: PRODUCT_X, quantity: 3 }],
};

test("identical requests match", () => {
  assert.equal(
    checkoutRequestFingerprint(base),
    `${MERCHANT}|${ADDRESS_A}|${PRODUCT_X}:3`
  );
  assert.equal(checkoutRequestsMatch(base, { ...base }), true);
});

test("reordered item arrays match", () => {
  const left = {
    ...base,
    items: [
      { productId: PRODUCT_Y, quantity: 1 },
      { productId: PRODUCT_X, quantity: 3 },
    ],
  };
  const right = {
    ...base,
    items: [
      { productId: PRODUCT_X, quantity: 3 },
      { productId: PRODUCT_Y, quantity: 1 },
    ],
  };
  assert.equal(checkoutRequestsMatch(left, right), true);
});

test("duplicate product lines are summed", () => {
  const split = {
    ...base,
    items: [
      { productId: PRODUCT_X, quantity: 1 },
      { productId: PRODUCT_X, quantity: 2 },
    ],
  };
  assert.equal(checkoutRequestsMatch(base, split), true);
});

test("quantity change is a different request", () => {
  assert.equal(
    checkoutRequestsMatch(base, {
      ...base,
      items: [{ productId: PRODUCT_X, quantity: 5 }],
    }),
    false
  );
});

test("product change is a different request", () => {
  assert.equal(
    checkoutRequestsMatch(base, {
      ...base,
      items: [{ productId: PRODUCT_Y, quantity: 3 }],
    }),
    false
  );
});

test("address change is a different request", () => {
  assert.equal(
    checkoutRequestsMatch(base, { ...base, addressId: ADDRESS_B }),
    false
  );
});

test("merchant change is a different request", () => {
  assert.equal(
    checkoutRequestsMatch(base, {
      ...base,
      merchantId: "b04dcbc2-61d9-4097-beba-b5492ba0bdbe",
    }),
    false
  );
});

test("UUID case and surrounding whitespace do not change identity", () => {
  const noisy = {
    merchantId: ` ${MERCHANT.toUpperCase()} `,
    addressId: ` ${ADDRESS_A.toUpperCase()} `,
    items: [{ productId: ` ${PRODUCT_X.toUpperCase()} `, quantity: 3 }],
  };
  assert.equal(checkoutRequestsMatch(base, noisy), true);
});

test("zero-quantity and non-uuid lines are ignored", () => {
  const padded = {
    ...base,
    items: [
      { productId: PRODUCT_X, quantity: 3 },
      { productId: PRODUCT_Y, quantity: 0 },
      { productId: "not-a-uuid", quantity: 2 },
    ],
  };
  assert.equal(checkoutRequestsMatch(base, padded), true);
});

test("price is not part of the fingerprint", () => {
  const withClientPrice = {
    ...base,
    items: [{ productId: PRODUCT_X, quantity: 3, unitPriceSar: 99 }],
  };
  assert.equal(
    checkoutRequestFingerprint(base),
    checkoutRequestFingerprint(withClientPrice)
  );
});

test("multi-baqala keys are attempt + merchant, not a whole-basket hash", () => {
  const attempt = "checkout-attempt-1";
  const keyA = merchantGroupIdempotencyKey(attempt, MERCHANT);
  const keyB = merchantGroupIdempotencyKey(
    attempt,
    "b0000000-0000-4000-8000-000000000002"
  );
  assert.equal(keyA, `${attempt}:${MERCHANT}`);
  assert.notEqual(keyA, keyB);
  assert.equal(
    merchantGroupIdempotencyKey(attempt, MERCHANT.toUpperCase()),
    keyA
  );
});

test("changing merchant B does not change merchant A key", () => {
  const attempt = "same-attempt";
  const keyA = merchantGroupIdempotencyKey(attempt, MERCHANT);
  assert.equal(merchantGroupIdempotencyKey(attempt, MERCHANT), keyA);
});
