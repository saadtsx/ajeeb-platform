/**
 * API-level E2E verification against real Supabase (no browser).
 * Usage: node --env-file=.env.local scripts/e2e-api-verify.mjs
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
    if (!process.env[t.slice(0, eq).trim()])
      process.env[t.slice(0, eq).trim()] = t.slice(eq + 1).trim();
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !anon) {
  console.error("Missing Supabase env");
  process.exit(1);
}

const ACCOUNTS = {
  customer: { email: "customer@ajeeb.test", password: "Customer@123" },
  merchant1: { email: "merchant1@ajeeb.test", password: "Merchant@123" },
  merchant2: { email: "merchant2@ajeeb.test", password: "Merchant@123" },
  driver1: { email: "driver1@ajeeb.test", password: "Driver@123" },
};

const MERCHANT1_ID = "b0000000-0000-4000-8000-000000000001";
const RICE_ID = "d0000000-0000-4000-8000-000000000001";
const MILK_ID = "d0000000-0000-4000-8000-000000000002";
const ADDRESS_ID = "e0000000-0000-4000-8000-000000000001";
const DRIVER_ID = "f0000000-0000-4000-8000-000000000001";

let passed = 0;
let failed = 0;

function ok(msg) {
  passed++;
  console.log(`  ✓ ${msg}`);
}

function fail(msg, detail) {
  failed++;
  console.error(`  ✗ ${msg}`, detail ?? "");
}

async function signIn(email, password) {
  const client = createClient(url, anon);
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`${email}: ${error.message}`);
  return client;
}

function placeOrderRow(data) {
  const row = Array.isArray(data) ? data[0] : data;
  return row ?? null;
}

async function placeCustomerOrder(client, opts) {
  return client.rpc("place_customer_order", {
    p_merchant_id: opts.merchantId,
    p_address_id: opts.addressId,
    p_items: opts.items,
    p_customer_note: opts.note ?? null,
    p_idempotency_key: opts.idempotencyKey ?? null,
  });
}

async function getProductStock(admin, productId) {
  const { data } = await admin
    .from("merchant_products")
    .select("stock_qty")
    .eq("id", productId)
    .single();
  return data?.stock_qty ?? null;
}

async function main() {
  console.log("Ajeeb API E2E verification\n");

  // 1. Nearby stores
  const customer = await signIn(ACCOUNTS.customer.email, ACCOUNTS.customer.password);
  const { data: nearby, error: nearbyErr } = await customer.rpc("get_nearby_merchants", {
    user_lat: 24.7136,
    user_lng: 46.6753,
    max_results: 50,
  });
  if (nearbyErr) fail("get_nearby_merchants", nearbyErr.message);
  else if (nearby?.length === 2) ok("get_nearby_merchants returns 2 stores");
  else fail("get_nearby_merchants count", nearby?.length);

  const farIds = (nearby ?? []).map((s) => s.id);
  if (!farIds.includes("b0000000-0000-4000-8000-000000000003"))
    ok("Far East Market outside radius");
  else fail("Far East Market should not appear");

  // 2. Customer profile
  const { data: profile } = await customer
    .from("users")
    .select("role, email")
    .eq("id", (await customer.auth.getUser()).data.user.id)
    .single();
  if (profile?.role === "customer") ok("customer role correct");
  else fail("customer role", profile);

  if (!serviceKey) {
    fail("place_customer_order tests", "SUPABASE_SERVICE_ROLE_KEY required");
    process.exit(1);
  }

  const admin = createClient(url, serviceKey);

  const mainItems = [
    { product_id: RICE_ID, quantity: 1 },
    { product_id: MILK_ID, quantity: 1 },
  ];
  const mainIdempotencyKey = `e2e-main-${Date.now()}`;

  const riceStockBefore = await getProductStock(admin, RICE_ID);
  const milkStockBefore = await getProductStock(admin, MILK_ID);
  if (riceStockBefore === null || milkStockBefore === null) {
    fail("read stock before checkout");
    process.exit(1);
  }

  const { data: placedData, error: placeErr } = await placeCustomerOrder(customer, {
    merchantId: MERCHANT1_ID,
    addressId: ADDRESS_ID,
    items: mainItems,
    idempotencyKey: mainIdempotencyKey,
    note: "e2e checkout",
  });

  const placed = placeOrderRow(placedData);
  if (placeErr) fail("place_customer_order", placeErr.message);
  else if (placed?.order_id && placed?.order_number) {
    ok(`place_customer_order ${placed.order_number}`);
  } else fail("place_customer_order returned no order");

  const orderId = placed?.order_id;
  if (!orderId) {
    console.error("Cannot continue without order");
    process.exit(1);
  }

  const riceStockAfter = await getProductStock(admin, RICE_ID);
  const milkStockAfter = await getProductStock(admin, MILK_ID);
  if (riceStockAfter === riceStockBefore - 1 && milkStockAfter === milkStockBefore - 1) {
    ok("stock decremented for rice and milk");
  } else {
    fail("stock decrement", { riceStockBefore, riceStockAfter, milkStockBefore, milkStockAfter });
  }

  const { data: dupData, error: dupErr } = await placeCustomerOrder(customer, {
    merchantId: MERCHANT1_ID,
    addressId: ADDRESS_ID,
    items: mainItems,
    idempotencyKey: mainIdempotencyKey,
  });
  const dup = placeOrderRow(dupData);
  if (dupErr) fail("idempotent retry", dupErr.message);
  else if (dup?.order_id === orderId) ok("idempotent retry returns same order");
  else fail("idempotent retry order mismatch", { expected: orderId, got: dup?.order_id });

  const { count: idemCount } = await admin
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("idempotency_key", mainIdempotencyKey);
  if (idemCount === 1) ok("single order row for idempotency key");
  else fail("idempotency key count", idemCount);

  const { count: ordersBeforeFail } = await admin
    .from("orders")
    .select("id", { count: "exact", head: true });

  const { error: oversellErr } = await placeCustomerOrder(customer, {
    merchantId: MERCHANT1_ID,
    addressId: ADDRESS_ID,
    items: [{ product_id: RICE_ID, quantity: 99999 }],
    idempotencyKey: `e2e-fail-${Date.now()}`,
  });
  if (oversellErr) ok(`insufficient stock rejected (${oversellErr.message})`);
  else fail("oversell should have been rejected");

  const { count: ordersAfterFail } = await admin
    .from("orders")
    .select("id", { count: "exact", head: true });
  if (ordersAfterFail === ordersBeforeFail) ok("failed checkout left no orphan order");
  else fail("orphan order on failed checkout", { ordersBeforeFail, ordersAfterFail });

  await admin
    .from("merchant_products")
    .update({ stock_qty: 1, is_available: true })
    .eq("id", RICE_ID);

  const lastUnitKey1 = `e2e-last-unit-1-${Date.now()}`;
  const { data: last1Data, error: last1Err } = await placeCustomerOrder(customer, {
    merchantId: MERCHANT1_ID,
    addressId: ADDRESS_ID,
    items: [{ product_id: RICE_ID, quantity: 1 }],
    idempotencyKey: lastUnitKey1,
  });
  if (last1Err) fail("last-unit first order", last1Err.message);
  else if (placeOrderRow(last1Data)?.order_id) ok("last-unit first order succeeded");
  else fail("last-unit first order missing id");

  const { error: last2Err } = await placeCustomerOrder(customer, {
    merchantId: MERCHANT1_ID,
    addressId: ADDRESS_ID,
    items: [{ product_id: RICE_ID, quantity: 1 }],
    idempotencyKey: `e2e-last-unit-2-${Date.now()}`,
  });
  if (last2Err) ok(`last-unit second order rejected (${last2Err.message})`);
  else fail("last-unit second order should fail");

  await admin
    .from("merchant_products")
    .update({
      stock_qty: riceStockAfter,
      is_available: riceStockAfter > 0,
    })
    .eq("id", RICE_ID);

  const { data: items } = await customer
    .from("order_items")
    .select("merchant_product_id")
    .eq("order_id", orderId);
  if (items?.length === 2) ok("order_items inserted via RPC");
  else fail("order_items count", items?.length);

  const { data: historyPlaced } = await customer
    .from("order_status_history")
    .select("status")
    .eq("order_id", orderId)
    .eq("status", "placed");
  if (historyPlaced?.length === 1) ok("order_status_history placed");
  else fail("order_status_history placed", historyPlaced?.length);

  // 4. Merchant flow
  const merchant1 = await signIn(ACCOUNTS.merchant1.email, ACCOUNTS.merchant1.password);
  const { data: mOrders } = await merchant1
    .from("orders")
    .select("id")
    .eq("id", orderId);
  if (mOrders?.length === 1) ok("merchant1 sees order");
  else fail("merchant1 order visibility", mOrders?.length);

  for (const status of ["accepted", "preparing", "ready_for_pickup"]) {
    const { error } = await merchant1.from("orders").update({ status }).eq("id", orderId);
    if (error) fail(`merchant update ${status}`, error.message);
    else {
      await merchant1.from("order_status_history").insert({
        order_id: orderId,
        status,
        changed_by: (await merchant1.auth.getUser()).data.user.id,
      });
      ok(`merchant status ${status}`);
    }
  }

  // 5. Merchant2 cannot see merchant1 order
  const merchant2 = await signIn(ACCOUNTS.merchant2.email, ACCOUNTS.merchant2.password);
  const { data: m2Orders } = await merchant2.from("orders").select("id").eq("id", orderId);
  if (!m2Orders?.length) ok("merchant2 cannot see merchant1 order");
  else fail("merchant2 RLS leak", m2Orders);

  // 6. Driver assignment (re-auth merchant1)
  const merchant1Again = await signIn(ACCOUNTS.merchant1.email, ACCOUNTS.merchant1.password);
  const { error: delErr } = await merchant1Again.from("deliveries").insert({
    order_id: orderId,
    driver_id: DRIVER_ID,
    status: "assigned",
    assigned_at: new Date().toISOString(),
  });
  if (delErr) fail("delivery insert", delErr.message);
  else ok("delivery row created");

  const { error: assignErr } = await merchant1Again
    .from("orders")
    .update({ status: "driver_assigned", driver_id: DRIVER_ID })
    .eq("id", orderId);
  if (assignErr) fail("order driver_assigned", assignErr.message);
  else ok("order driver_assigned");

  await merchant1Again.from("order_status_history").insert({
    order_id: orderId,
    status: "driver_assigned",
    changed_by: (await merchant1Again.auth.getUser()).data.user.id,
    note: "Driver assigned",
  });

  // 7. Driver sees delivery
  const driver = await signIn(ACCOUNTS.driver1.email, ACCOUNTS.driver1.password);
  const { data: driverDel, error: driverDelErr } = await driver
    .from("deliveries")
    .select("id, status")
    .eq("order_id", orderId)
    .single();
  if (driverDelErr || !driverDel) fail("driver sees assigned delivery", driverDelErr?.message);
  else ok("driver sees assigned delivery");

  const delId = driverDel?.id;
  const flow = [
    { del: "arrived_at_store", order: "arrived_at_store" },
    { del: "picked_up", order: "on_the_way" },
    { del: "arrived_at_customer", order: "arrived_at_customer" },
  ];
  for (const step of flow) {
    const { error } = await driver
      .from("deliveries")
      .update({ status: step.del })
      .eq("id", delId);
    if (error) fail(`delivery ${step.del}`, error.message);
    else ok(`delivery ${step.del}`);
    if (step.order) {
      const { error: oErr } = await driver
        .from("orders")
        .update({ status: step.order })
        .eq("id", orderId);
      if (oErr) fail(`order ${step.order}`, oErr.message);
      const { error: hErr } = await driver.from("order_status_history").insert({
        order_id: orderId,
        status: step.order,
        changed_by: (await driver.auth.getUser()).data.user.id,
      });
      if (hErr) fail(`history ${step.order}`, hErr.message);
      else ok(`order/history ${step.order}`);
    }
  }

  // Proof upload simulation (storage needs real file - verify bucket exists)
  const { data: buckets } = await admin.storage.listBuckets();
  if (buckets?.some((b) => b.id === "delivery-proofs")) ok("delivery-proofs bucket exists");
  else fail("delivery-proofs bucket missing");

  const proofPath = `${delId}/e2e-test.jpg`;
  const jpegBytes = Uint8Array.from([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x43,
    0x00, 0x08, 0x06, 0x06, 0x07, 0x06, 0x05, 0x08, 0x07, 0x07, 0x07, 0x09,
    0x09, 0x08, 0x0a, 0x0c, 0x14, 0x0d, 0x0c, 0x0b, 0x0b, 0x0c, 0x19, 0x12,
    0x13, 0x0f, 0x14, 0x1d, 0x1a, 0x1f, 0x1e, 0x1d, 0x1a, 0x1c, 0x1c, 0x20,
    0x24, 0x2e, 0x27, 0x20, 0x22, 0x2c, 0x23, 0x1c, 0x1c, 0x28, 0x37, 0x29,
    0x2c, 0x30, 0x31, 0x34, 0x34, 0x34, 0x1f, 0x27, 0x39, 0x3d, 0x38, 0x32,
    0x3c, 0x2e, 0x33, 0x34, 0x32, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01,
    0x00, 0x01, 0x01, 0x01, 0x11, 0x00, 0xff, 0xc4, 0x00, 0x1f, 0x00, 0x00,
    0x01, 0x05, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x00, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x00, 0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08,
    0x09, 0x0a, 0x0b, 0xff, 0xc4, 0x00, 0xb5, 0x10, 0x00, 0x02, 0x01, 0x03,
    0x03, 0x02, 0x04, 0x03, 0x05, 0x05, 0x04, 0x04, 0x00, 0x00, 0x01, 0x7d,
    0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05, 0x12, 0x21, 0x31, 0x41, 0x06,
    0x13, 0x51, 0x61, 0x07, 0x22, 0x71, 0x14, 0x32, 0x81, 0x91, 0xa1, 0x08,
    0x23, 0x42, 0xb1, 0xc1, 0x15, 0x52, 0xd1, 0xf0, 0x24, 0x33, 0x62, 0x72,
    0x82, 0x09, 0x0a, 0x16, 0x17, 0x18, 0x19, 0x1a, 0x25, 0x26, 0x27, 0x28,
    0x29, 0x2a, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45,
    0x46, 0x47, 0x48, 0x49, 0x4a, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59,
    0x5a, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6a, 0x73, 0x74, 0x75,
    0x76, 0x77, 0x78, 0x79, 0x7a, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88, 0x89,
    0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9a, 0xa2, 0xa3,
    0xa4, 0xa5, 0xa6, 0xa7, 0xa8, 0xa9, 0xaa, 0xb2, 0xb3, 0xb4, 0xb5, 0xb6,
    0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7, 0xc8, 0xc9,
    0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda, 0xe1, 0xe2,
    0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf1, 0xf2, 0xf3, 0xf4,
    0xf5, 0xf6, 0xf7, 0xf8, 0xf9, 0xfa, 0xff, 0xda, 0x00, 0x08, 0x01, 0x01,
    0x00, 0x00, 0x3f, 0x00, 0xfb, 0xd5, 0xdb, 0x20, 0xa8, 0xf1, 0x45, 0x00,
    0x14, 0x51, 0x45, 0x00, 0xff, 0xd9,
  ]);
  const { error: uploadErr } = await driver.storage
    .from("delivery-proofs")
    .upload(proofPath, new Blob([jpegBytes], { type: "image/jpeg" }), {
      upsert: false,
      contentType: "image/jpeg",
    });
  if (uploadErr) fail("driver proof upload", uploadErr.message);
  else ok("driver proof upload");

  await driver.from("deliveries").update({ proof_image_url: proofPath }).eq("id", delId);
  await driver.from("delivery_proofs").insert({
    delivery_id: delId,
    driver_id: DRIVER_ID,
    image_url: proofPath,
    note: "e2e",
  });

  const { error: deliveredErr } = await driver
    .from("deliveries")
    .update({ status: "delivered", delivered_at: new Date().toISOString() })
    .eq("id", delId);
  if (deliveredErr) fail("delivery delivered", deliveredErr.message);
  else ok("delivery delivered");

  await driver.from("orders").update({ status: "delivered" }).eq("id", orderId);
  await driver.from("order_status_history").insert({
    order_id: orderId,
    status: "delivered",
    changed_by: (await driver.auth.getUser()).data.user.id,
  });

  // 8. Customer timeline
  const customer2 = await signIn(ACCOUNTS.customer.email, ACCOUNTS.customer.password);
  const { data: history } = await customer2
    .from("order_status_history")
    .select("status")
    .eq("order_id", orderId)
    .order("created_at", { ascending: true });
  const statuses = (history ?? []).map((h) => h.status);
  const expected = [
    "placed",
    "accepted",
    "preparing",
    "ready_for_pickup",
    "driver_assigned",
    "arrived_at_store",
    "on_the_way",
    "arrived_at_customer",
    "delivered",
  ];
  const missing = expected.filter((s) => !statuses.includes(s));
  if (!missing.length) ok("customer timeline has all statuses");
  else fail("customer timeline missing", missing.join(", "));

  // 9. Service role not in client bundle check (static)
  const grepSafe = !existsSync(resolve(__dirname, "../lib/supabase/client.ts")) ||
    !readFileSync(resolve(__dirname, "../lib/supabase/client.ts"), "utf8").includes(
      "SERVICE_ROLE"
    );
  if (grepSafe) ok("client.ts has no service role key");
  else fail("client.ts may expose service role");

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
