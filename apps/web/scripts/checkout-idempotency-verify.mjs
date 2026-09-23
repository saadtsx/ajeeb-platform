/**
 * Live idempotency semantics: same key + same request replays;
 * same key + different request conflicts without a second order.
 * Usage: node --env-file=.env.local scripts/checkout-idempotency-verify.mjs
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync, existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const envPath = resolve(__dirname, "../.env.local");
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq === -1) continue;
    if (!process.env[t.slice(0, eq).trim()]) {
      process.env[t.slice(0, eq).trim()] = t.slice(eq + 1).trim();
    }
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !anon || !serviceKey) {
  console.error("Missing Supabase env");
  process.exit(1);
}

const MERCHANT = "b0000000-0000-4000-8000-000000000001";
const MERCHANT_B = "b0000000-0000-4000-8000-000000000002";
const OTHER_MERCHANT = "b04dcbc2-61d9-4097-beba-b5492ba0bdbe";
const ADDRESS_HOME = "e0000000-0000-4000-8000-000000000001";
const ADDRESS_MOM = "e0000000-0000-4000-8000-000000000002";
const PRODUCT_A = "17a7582f-8ccc-41b9-adff-fc8e60962341";
const PRODUCT_B = "94032c22-05a7-415e-8259-d3cd4d897d8e";
const PRODUCT_M2 = "140c74f3-f1b0-4661-a49a-521a1af8086a";

let passed = 0;
let failed = 0;
const created = [];

function ok(msg) {
  passed++;
  console.log(`  ✓ ${msg}`);
}
function fail(msg, detail) {
  failed++;
  console.error(`  ✗ ${msg}`, detail ?? "");
}
function row(data) {
  return (Array.isArray(data) ? data[0] : data) ?? null;
}
function isConflict(error) {
  return /idempotency_conflict/i.test(
    [error?.message, error?.details, error?.hint].filter(Boolean).join(" ")
  );
}

async function place(client, opts) {
  return client.rpc("place_customer_order", {
    p_merchant_id: opts.merchantId ?? MERCHANT,
    p_address_id: opts.addressId ?? ADDRESS_HOME,
    p_items: opts.items,
    p_customer_note: opts.note ?? "idempotency-verify",
    p_idempotency_key: opts.key,
  });
}

async function countByKey(admin, key) {
  const { count } = await admin
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("idempotency_key", key);
  return count ?? 0;
}

async function main() {
  console.log("Ajeeb checkout idempotency verification\n");
  const customer = createClient(url, anon);
  const { error: authErr } = await customer.auth.signInWithPassword({
    email: "customer@ajeeb.test",
    password: "Customer@123",
  });
  if (authErr) throw authErr;
  const admin = createClient(url, serviceKey);

  const { data: stockA0 } = await admin
    .from("merchant_products")
    .select("stock_qty, price_sar")
    .eq("id", PRODUCT_A)
    .single();
  const { data: stockB0 } = await admin
    .from("merchant_products")
    .select("stock_qty")
    .eq("id", PRODUCT_B)
    .single();
  const { data: stockM2 } = await admin
    .from("merchant_products")
    .select("stock_qty, merchant_id")
    .eq("id", PRODUCT_M2)
    .single();
  if (stockM2?.merchant_id !== MERCHANT_B) {
    fail("merchant-B product fixture belongs to North Riyadh", stockM2);
  }

  const stamp = Date.now();
  const itemsA = [{ product_id: PRODUCT_A, quantity: 3 }];

  // 1. New key → new order
  const key1 = `idem-new-${stamp}`;
  const first = await place(customer, { items: itemsA, key: key1 });
  const placed = row(first.data);
  if (first.error || !placed?.order_id || placed.is_new !== true) {
    fail("1 new key creates order", first.error?.message ?? first.data);
  } else {
    created.push(placed.order_id);
    ok(`1 new order ${placed.order_number}`);
  }

  // 2. Same key + identical request
  const same = await place(customer, { items: itemsA, key: key1 });
  const sameRow = row(same.data);
  if (
    !same.error &&
    sameRow?.order_id === placed?.order_id &&
    sameRow?.is_new === false
  ) {
    ok("2 identical retry returns same order is_new=false");
  } else {
    fail("2 identical retry", same.error?.message ?? same.data);
  }

  // 7. Reordered duplicate lines still match
  const reordered = await place(customer, {
    items: [
      { product_id: PRODUCT_A, quantity: 1 },
      { product_id: PRODUCT_A, quantity: 2 },
    ],
    key: key1,
    note: "  note whitespace should not create a new order  ",
  });
  const reorderedRow = row(reordered.data);
  if (
    !reordered.error &&
    reorderedRow?.order_id === placed?.order_id &&
    reorderedRow?.is_new === false
  ) {
    ok("7 grouped/reordered identical request still matches");
  } else {
    fail("7 grouped identical request", reordered.error?.message ?? reordered.data);
  }

  // 3. Quantity change → conflict
  const qty = await place(customer, {
    items: [{ product_id: PRODUCT_A, quantity: 5 }],
    key: key1,
  });
  if (isConflict(qty.error) && (await countByKey(admin, key1)) === 1) {
    ok("3 quantity change conflicts; no second order");
  } else {
    fail("3 quantity change", qty.error?.message ?? qty.data);
  }

  // 4. Product change → conflict
  const prod = await place(customer, {
    items: [{ product_id: PRODUCT_B, quantity: 3 }],
    key: key1,
  });
  if (isConflict(prod.error) && (await countByKey(admin, key1)) === 1) {
    ok("4 product change conflicts; no second order");
  } else {
    fail("4 product change", prod.error?.message ?? prod.data);
  }

  // 5. Address change → conflict
  const addr = await place(customer, {
    items: itemsA,
    key: key1,
    addressId: ADDRESS_MOM,
  });
  if (isConflict(addr.error) && (await countByKey(admin, key1)) === 1) {
    ok("5 address change conflicts; no second order");
  } else {
    fail("5 address change", addr.error?.message ?? addr.data);
  }

  // 6. Merchant change → conflict
  const merch = await place(customer, {
    items: itemsA,
    key: key1,
    merchantId: OTHER_MERCHANT,
  });
  if (isConflict(merch.error) && (await countByKey(admin, key1)) === 1) {
    ok("6 merchant change conflicts; no second order");
  } else {
    fail("6 merchant change", merch.error?.message ?? merch.data);
  }

  // 8. Concurrent same key + identical request
  const keyC = `idem-conc-${stamp}`;
  const [c1, c2] = await Promise.all([
    place(customer, { items: itemsA, key: keyC }),
    place(customer, { items: itemsA, key: keyC }),
  ]);
  const r1 = row(c1.data);
  const r2 = row(c2.data);
  const concurrentId = r1?.order_id || r2?.order_id;
  if (concurrentId) created.push(concurrentId);
  const concCount = await countByKey(admin, keyC);
  const sameIds = r1?.order_id && r1.order_id === r2?.order_id;
  const oneNew =
    [r1?.is_new, r2?.is_new].filter((value) => value === true).length === 1;
  if (concCount === 1 && sameIds && oneNew) {
    ok("8 concurrent identical requests create exactly one order");
  } else {
    fail("8 concurrent", {
      concCount,
      ids: [r1?.order_id, r2?.order_id],
      is_new: [r1?.is_new, r2?.is_new],
      errors: [c1.error?.message, c2.error?.message].filter(Boolean),
    });
  }

  // 9. Ambiguous-network retry of the same request
  const retryAfter = await place(customer, { items: itemsA, key: keyC });
  const retryAfterRow = row(retryAfter.data);
  if (
    !retryAfter.error &&
    retryAfterRow?.order_id === concurrentId &&
    retryAfterRow?.is_new === false
  ) {
    ok("9 retry after ambiguous success returns the same order");
  } else {
    fail("9 retry after success", retryAfter.error?.message ?? retryAfter.data);
  }

  // 11 already covered by counts === 1 on conflicts

  // 12. Fresh key after conflict succeeds
  const keyFresh = `idem-fresh-${stamp}`;
  const fresh = await place(customer, {
    items: [{ product_id: PRODUCT_A, quantity: 3 }],
    key: keyFresh,
  });
  const freshRow = row(fresh.data);
  if (
    !fresh.error &&
    freshRow?.is_new === true &&
    freshRow?.order_id &&
    freshRow.order_id !== placed?.order_id
  ) {
    created.push(freshRow.order_id);
    ok("12 fresh key after conflict creates a new order");
  } else {
    fail("12 fresh key", fresh.error?.message ?? fresh.data);
  }

  // 13. Price change with SAME semantic request still replays
  const { data: itemBefore } = await admin
    .from("order_items")
    .select("unit_price_sar")
    .eq("order_id", placed.order_id)
    .eq("merchant_product_id", PRODUCT_A)
    .maybeSingle();
  await admin
    .from("merchant_products")
    .update({ price_sar: Number(stockA0.price_sar) + 5 })
    .eq("id", PRODUCT_A);
  const priced = await place(customer, { items: itemsA, key: key1 });
  const pricedRow = row(priced.data);
  const { data: itemAfter } = await admin
    .from("order_items")
    .select("unit_price_sar")
    .eq("order_id", placed.order_id)
    .eq("merchant_product_id", PRODUCT_A)
    .maybeSingle();
  await admin
    .from("merchant_products")
    .update({ price_sar: stockA0.price_sar, stock_qty: stockA0.stock_qty, is_available: true })
    .eq("id", PRODUCT_A);
  if (stockM2) {
    await admin
      .from("merchant_products")
      .update({ stock_qty: stockM2.stock_qty, is_available: true })
      .eq("id", PRODUCT_M2);
  }
  if (
    !priced.error &&
    pricedRow?.order_id === placed.order_id &&
    pricedRow?.is_new === false &&
    Number(itemAfter?.unit_price_sar) === Number(itemBefore?.unit_price_sar)
  ) {
    ok("13 price change does not alter replay of the same request");
  } else {
    fail("13 price change replay", {
      error: priced.error?.message,
      pricedRow,
      itemBefore,
      itemAfter,
    });
  }

  // 14–16. Cached Umar orchestration: one attempt key + per-merchant suffix.
  // Each group is still one place_customer_order. Not atomic.
  const itemsM2 = [{ product_id: PRODUCT_M2, quantity: 2 }];
  const attemptKey = `multi-${stamp}`;
  const keyGroupA = `${attemptKey}:${MERCHANT}`;
  const keyGroupB = `${attemptKey}:${MERCHANT_B}`;

  const groupA = await place(customer, {
    items: itemsA,
    key: keyGroupA,
    merchantId: MERCHANT,
  });
  const groupARow = row(groupA.data);
  const groupB = await place(customer, {
    items: itemsM2,
    key: keyGroupB,
    merchantId: MERCHANT_B,
  });
  const groupBRow = row(groupB.data);
  if (groupARow?.order_id) created.push(groupARow.order_id);
  if (groupBRow?.order_id) created.push(groupBRow.order_id);
  if (
    !groupA.error &&
    !groupB.error &&
    groupARow?.is_new === true &&
    groupBRow?.is_new === true &&
    groupARow?.order_id &&
    groupBRow?.order_id &&
    groupARow.order_id !== groupBRow.order_id
  ) {
    const { data: orderA } = await admin
      .from("orders")
      .select("merchant_id, delivery_address_id, delivery_fee_sar, subtotal_sar")
      .eq("id", groupARow.order_id)
      .single();
    const { data: orderB } = await admin
      .from("orders")
      .select("merchant_id, delivery_address_id, delivery_fee_sar, subtotal_sar")
      .eq("id", groupBRow.order_id)
      .single();
    if (
      orderA?.merchant_id === MERCHANT &&
      orderB?.merchant_id === MERCHANT_B &&
      orderA?.delivery_address_id === ADDRESS_HOME &&
      orderB?.delivery_address_id === ADDRESS_HOME
    ) {
      ok(
        `14 sequential two-merchant checkout creates two orders (${groupARow.order_number}, ${groupBRow.order_number})`
      );
    } else {
      fail("14 two-merchant orders keep merchant+address authority", {
        orderA,
        orderB,
      });
    }
  } else {
    fail("14 sequential two-merchant checkout", {
      a: groupA.error?.message ?? groupA.data,
      b: groupB.error?.message ?? groupB.data,
    });
  }

  const retryA = await place(customer, {
    items: itemsA,
    key: keyGroupA,
    merchantId: MERCHANT,
  });
  const retryB = await place(customer, {
    items: itemsM2,
    key: keyGroupB,
    merchantId: MERCHANT_B,
  });
  const retryARow = row(retryA.data);
  const retryBRow = row(retryB.data);
  if (
    !retryA.error &&
    !retryB.error &&
    retryARow?.order_id === groupARow?.order_id &&
    retryBRow?.order_id === groupBRow?.order_id &&
    retryARow?.is_new === false &&
    retryBRow?.is_new === false &&
    (await countByKey(admin, keyGroupA)) === 1 &&
    (await countByKey(admin, keyGroupB)) === 1
  ) {
    ok("15 identical multi-baqala retry replays each merchant order");
  } else {
    fail("15 multi-baqala retry", {
      retryA: retryA.error?.message ?? retryA.data,
      retryB: retryB.error?.message ?? retryB.data,
    });
  }

  const partialAttempt = `partial-${stamp}`;
  const keyPartialA = `${partialAttempt}:${MERCHANT}`;
  const keyPartialB = `${partialAttempt}:${MERCHANT_B}`;
  const partialA = await place(customer, {
    items: itemsA,
    key: keyPartialA,
    merchantId: MERCHANT,
  });
  const partialARow = row(partialA.data);
  const partialB = await place(customer, {
    items: itemsA,
    key: keyPartialB,
    merchantId: MERCHANT_B,
  });
  const partialBCode = [partialB.error?.message, partialB.error?.details]
    .filter(Boolean)
    .join(" ");
  if (partialARow?.order_id) created.push(partialARow.order_id);
  if (
    partialARow?.is_new === true &&
    /product_unavailable/i.test(partialBCode) &&
    (await countByKey(admin, keyPartialA)) === 1 &&
    (await countByKey(admin, keyPartialB)) === 0
  ) {
    const retryPartialA = await place(customer, {
      items: itemsA,
      key: keyPartialA,
      merchantId: MERCHANT,
    });
    const retryPartialARow = row(retryPartialA.data);
    const retryPartialB = await place(customer, {
      items: itemsA,
      key: keyPartialB,
      merchantId: MERCHANT_B,
    });
    if (
      retryPartialARow?.order_id === partialARow.order_id &&
      retryPartialARow?.is_new === false &&
      /product_unavailable/i.test(
        [retryPartialB.error?.message, retryPartialB.error?.details]
          .filter(Boolean)
          .join(" ")
      ) &&
      (await countByKey(admin, keyPartialA)) === 1 &&
      (await countByKey(admin, keyPartialB)) === 0
    ) {
      ok("16 partial failure: A remains, B rejected, retry does not duplicate A");
    } else {
      fail("16 partial retry", {
        retryA: retryPartialA.error?.message ?? retryPartialA.data,
        retryB: retryPartialB.error?.message ?? retryPartialB.data,
      });
    }
  } else {
    fail("16 partial A-success B-product_unavailable", {
      a: partialA.error?.message ?? partialA.data,
      b: partialB.error?.message ?? partialB.data,
    });
  }

  await admin
    .from("merchant_products")
    .update({ stock_qty: stockA0.stock_qty, is_available: true })
    .eq("id", PRODUCT_A);
  await admin
    .from("merchant_products")
    .update({ stock_qty: stockB0.stock_qty, is_available: true })
    .eq("id", PRODUCT_B);
  if (stockM2) {
    await admin
      .from("merchant_products")
      .update({ stock_qty: stockM2.stock_qty, is_available: true })
      .eq("id", PRODUCT_M2);
  }
  for (const id of created) {
    await admin.from("orders").update({ status: "cancelled" }).eq("id", id);
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
