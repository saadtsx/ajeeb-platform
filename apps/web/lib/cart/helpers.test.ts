import assert from "node:assert/strict";
import { test } from "vitest";
import {
  cartDeliveryFee,
  cartHasItems,
  cartItemCount,
  cartSubtotal,
  findCartItem,
  groupBelowMin,
  groupDeliveryFee,
  groupSubtotal,
  normalizeCart,
  pruneCart,
} from "./helpers";
import type { CartMerchantGroup, CartState } from "./types";

const MERCHANT_A = "b0000000-0000-4000-8000-000000000001";
const MERCHANT_B = "b0000000-0000-4000-8000-000000000002";
const PRODUCT_X = "17a7582f-8ccc-41b9-adff-fc8e60962341";
const PRODUCT_Y = "94032c22-05a7-415e-8259-d3cd4d897d8e";

function group(
  merchantId: string,
  merchantName: string,
  items: CartMerchantGroup["items"],
  extra?: Partial<CartMerchantGroup>
): CartMerchantGroup {
  return {
    merchantId,
    merchantName,
    deliveryFeeSar: 12,
    minOrderSar: 25,
    freeDeliveryThresholdSar: 80,
    items,
    ...extra,
  };
}

const twoStoreCart: CartState = {
  groups: [
    group(MERCHANT_A, "Olaya", [
      {
        productId: PRODUCT_X,
        nameAr: "أ",
        nameEn: "A",
        unit: "pcs",
        unitPriceSar: 12,
        quantity: 3,
      },
    ]),
    group(
      MERCHANT_B,
      "North",
      [
        {
          productId: PRODUCT_Y,
          nameAr: "ب",
          nameEn: "B",
          unit: "pcs",
          unitPriceSar: 20,
          quantity: 2,
        },
      ],
      { deliveryFeeSar: 15, minOrderSar: 30, freeDeliveryThresholdSar: 100 }
    ),
  ],
};

test("two-merchant cart has items and independent group totals", () => {
  assert.equal(cartHasItems(twoStoreCart), true);
  assert.equal(cartItemCount(twoStoreCart), 5);
  assert.equal(groupSubtotal(twoStoreCart.groups[0]), 36);
  assert.equal(groupSubtotal(twoStoreCart.groups[1]), 40);
  assert.equal(cartSubtotal(twoStoreCart), 76);
});

test("delivery fee and minimum are per merchant, not combined", () => {
  assert.equal(groupDeliveryFee(twoStoreCart.groups[0]), 12);
  assert.equal(groupDeliveryFee(twoStoreCart.groups[1]), 15);
  assert.equal(cartDeliveryFee(twoStoreCart), 27);
  assert.equal(groupBelowMin(twoStoreCart.groups[0]), false);
  assert.equal(groupBelowMin(twoStoreCart.groups[1]), false);
});

test("free-delivery threshold is evaluated per group subtotal", () => {
  const over = group(MERCHANT_A, "Olaya", [
    {
      productId: PRODUCT_X,
      nameAr: "أ",
      nameEn: "A",
      unit: "pcs",
      unitPriceSar: 40,
      quantity: 2,
    },
  ]);
  assert.equal(groupDeliveryFee(over), 0);
});

test("findCartItem searches across merchant groups", () => {
  assert.equal(findCartItem(twoStoreCart, PRODUCT_Y)?.quantity, 2);
  assert.equal(findCartItem(twoStoreCart, "missing"), undefined);
});

test("normalizeCart migrates v1 single-merchant baskets", () => {
  const migrated = normalizeCart({
    merchantId: MERCHANT_A,
    merchantName: "Olaya",
    deliveryFeeSar: 12,
    minOrderSar: 25,
    freeDeliveryThresholdSar: 80,
    items: [
      {
        productId: PRODUCT_X,
        nameAr: "أ",
        nameEn: "A",
        unit: "pcs",
        unitPriceSar: 10,
        quantity: 1,
      },
    ],
  });
  assert.equal(migrated?.groups.length, 1);
  assert.equal(migrated?.groups[0]?.merchantId, MERCHANT_A);
});

test("pruneCart drops empty merchant groups", () => {
  const pruned = pruneCart({
    groups: [
      group(MERCHANT_A, "Olaya", []),
      group(MERCHANT_B, "North", [
        {
          productId: PRODUCT_Y,
          nameAr: "ب",
          nameEn: "B",
          unit: "pcs",
          unitPriceSar: 10,
          quantity: 1,
        },
      ]),
    ],
  });
  assert.equal(pruned?.groups.length, 1);
  assert.equal(pruned?.groups[0]?.merchantId, MERCHANT_B);
});

test("three-merchant cart keeps independent groups", () => {
  const merchantC = "b0000000-0000-4000-8000-000000000003";
  const cart: CartState = {
    groups: [
      ...twoStoreCart.groups,
      group(merchantC, "Far East", [
        {
          productId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          nameAr: "ج",
          nameEn: "C",
          unit: "pcs",
          unitPriceSar: 8,
          quantity: 1,
        },
      ]),
    ],
  };
  assert.equal(cart.groups.length, 3);
  assert.equal(cartItemCount(cart), 6);
  assert.equal(cartSubtotal(cart), 84);
});
