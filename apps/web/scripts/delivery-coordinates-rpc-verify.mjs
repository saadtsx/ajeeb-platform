/**
 * Live attack + regression for get_order_delivery_coordinates(p_order_id).
 *
 * Fulfillment GPS is for assigned-driver navigation via getDriverDeliveryDetail.
 * Clients must not look up arbitrary order UUIDs.
 *
 * Usage:
 *   node --env-file=.env.local scripts/delivery-coordinates-rpc-verify.mjs --expect-open
 *   node --env-file=.env.local scripts/delivery-coordinates-rpc-verify.mjs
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
const expectOpen = process.argv.includes("--expect-open");
const MERCHANT_ID = "b0000000-0000-4000-8000-000000000001";
const ADDRESS_ID = "e0000000-0000-4000-8000-000000000001";
const DRIVER_ROW_ID = "f0000000-0000-4000-8000-000000000001";
const MISSING_ORDER = "00000000-0000-4000-8000-000000000000";

if (!url || !anon || !serviceKey) {
  console.error("Missing Supabase env");
  process.exit(1);
}

let passed = 0;
let failed = 0;
function ok(msg, detail) {
  passed++;
  console.log(`  ✓ ${msg}${detail ? ` — ${detail}` : ""}`);
}
function fail(msg, detail) {
  failed++;
  console.error(`  ✗ ${msg}`, detail ?? "");
}

function rowOf(data) {
  const row = Array.isArray(data) ? data[0] : data;
  if (row && row.lat != null && row.lng != null) {
    return { lat: Number(row.lat), lng: Number(row.lng) };
  }
  return null;
}

async function signIn(email, password) {
  const client = createClient(url, anon);
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`${email}: ${error.message}`);
  return client;
}

async function readCoords(client, orderId) {
  const { data, error } = await client.rpc("get_order_delivery_coordinates", {
    p_order_id: orderId,
  });
  return { point: rowOf(data), error, raw: data };
}

function leaked(result) {
  return Boolean(result.point) && !result.error;
}

function blocked(result) {
  return Boolean(result.error) && !result.point;
}

async function main() {
  console.log(
    `Ajeeb get_order_delivery_coordinates verification (${expectOpen ? "expect OPEN / forensic" : "expect BLOCKED"})\n`
  );

  const admin = createClient(url, serviceKey);
  const customer = await signIn("customer@ajeeb.test", "Customer@123");
  const merchant = await signIn("merchant1@ajeeb.test", "Merchant@123");
  const foreignMerchant = await signIn("merchant2@ajeeb.test", "Merchant@123");
  const driver = await signIn("driver1@ajeeb.test", "Driver@123");

  const { data: catalog } = await customer
    .from("merchant_products")
    .select("id, stock_qty")
    .eq("merchant_id", MERCHANT_ID)
    .eq("is_available", true)
    .gte("price_sar", 12)
    .gte("stock_qty", 1)
    .limit(1)
    .maybeSingle();
  if (!catalog?.id) {
    fail("catalog fixture", "none");
    process.exit(1);
  }
  const stockBefore = catalog.stock_qty;

  const { data: placedData, error: placeErr } = await customer.rpc(
    "place_customer_order",
    {
      p_merchant_id: MERCHANT_ID,
      p_address_id: ADDRESS_ID,
      p_items: [{ product_id: catalog.id, quantity: 1 }],
      p_customer_note: "coords-rpc-audit",
      p_idempotency_key: `coords-rpc-${Date.now()}`,
    }
  );
  const placed = Array.isArray(placedData) ? placedData[0] : placedData;
  if (placeErr || !placed?.order_id) {
    fail("place_customer_order", placeErr?.message ?? placedData);
    process.exit(1);
  }
  ok(`placed own order ${placed.order_number}`, placed.order_id);
  const ownOrderId = placed.order_id;

  const { data: foreignOrder } = await admin
    .from("orders")
    .select("id, customer_id, merchant_id, order_number")
    .neq("customer_id", (await customer.auth.getUser()).data.user.id)
    .not("delivery_location", "is", null)
    .limit(1)
    .maybeSingle();
  if (!foreignOrder?.id) {
    fail("foreign order fixture", "none");
    process.exit(1);
  }
  ok(`foreign order fixture ${foreignOrder.order_number}`, foreignOrder.id);

  let deliveryId = null;
  try {
    const trustedOwn = await readCoords(admin, ownOrderId);
    if (leaked(trustedOwn)) {
      ok(
        "service_role can read checkout GPS",
        `${trustedOwn.point.lat},${trustedOwn.point.lng}`
      );
    } else {
      fail("service_role can read checkout GPS", trustedOwn.error?.message);
    }

    const own = await readCoords(customer, ownOrderId);
    const foreign = await readCoords(customer, foreignOrder.id);
    const missing = await readCoords(customer, MISSING_ORDER);
    const badUuid = await customer.rpc("get_order_delivery_coordinates", {
      p_order_id: "not-a-uuid",
    });
    const merchantOwn = await readCoords(merchant, ownOrderId);
    const merchantForeign = await readCoords(merchant, foreignOrder.id);
    const otherMerchantOwn = await readCoords(foreignMerchant, ownOrderId);
    const driverUnassigned = await readCoords(driver, ownOrderId);
    const anonRead = await readCoords(createClient(url, anon), ownOrderId);
    const repeatA = await readCoords(customer, foreignOrder.id);
    const repeatB = await readCoords(customer, foreignOrder.id);

    if (expectOpen) {
      if (leaked(own)) ok("customer → own order GPS (CONFIRMED readable)", `${own.point.lat},${own.point.lng}`);
      else fail("customer → own order GPS expected readable", own.error?.message);
      if (leaked(foreign)) {
        ok(
          "customer → foreign order GPS (CONFIRMED IDOR)",
          `${foreign.point.lat},${foreign.point.lng}`
        );
      } else fail("customer → foreign order GPS expected IDOR", foreign.error?.message);
      if (leaked(merchantOwn)) ok("merchant JWT → own-store order GPS", `${merchantOwn.point.lat},${merchantOwn.point.lng}`);
      else fail("merchant JWT → own-store order GPS expected readable", merchantOwn.error?.message);
      if (leaked(merchantForeign) || leaked(otherMerchantOwn)) {
        ok(
          "merchant JWT → unrelated order GPS (CONFIRMED)",
          leaked(otherMerchantOwn)
            ? `${otherMerchantOwn.point.lat},${otherMerchantOwn.point.lng}`
            : `${merchantForeign.point.lat},${merchantForeign.point.lng}`
        );
      } else {
        fail("merchant JWT → unrelated order GPS expected readable in forensic mode");
      }
      if (leaked(driverUnassigned)) {
        ok(
          "unassigned driver → order GPS (CONFIRMED)",
          `${driverUnassigned.point.lat},${driverUnassigned.point.lng}`
        );
      } else fail("unassigned driver GPS expected readable", driverUnassigned.error?.message);
      if (leaked(anonRead)) ok("anon → order GPS (CONFIRMED)", `${anonRead.point.lat},${anonRead.point.lng}`);
      else fail("anon GPS expected readable", anonRead.error?.message);
      if (leaked(repeatA) && leaked(repeatB)) ok("repeated foreign reads both returned GPS");
      else fail("repeated foreign reads", { repeatA, repeatB });
      if (!leaked(missing)) ok("nonexistent order returns no GPS", missing.error?.message ?? "empty");
      else fail("nonexistent order should not return GPS", missing.point);
      if (badUuid.error) ok("malformed UUID rejected", badUuid.error.message);
      else fail("malformed UUID rejected", badUuid.data);
    } else {
      if (blocked(own)) ok(`customer → own order blocked (${own.error.code ?? own.error.message})`);
      else fail("customer → own order blocked", own.point ?? own.error?.message);
      if (blocked(foreign)) ok(`customer → foreign order blocked (${foreign.error.code ?? foreign.error.message})`);
      else fail("customer → foreign order blocked", foreign.point ?? foreign.error?.message);
      if (blocked(merchantOwn)) {
        ok(`merchant JWT → own-store order blocked (${merchantOwn.error.code ?? merchantOwn.error.message})`);
      } else fail("merchant JWT → own-store order blocked", merchantOwn.point);
      if (blocked(otherMerchantOwn)) {
        ok(
          `foreign merchant → order blocked (${otherMerchantOwn.error.code ?? otherMerchantOwn.error.message})`
        );
      } else fail("foreign merchant → order blocked", otherMerchantOwn.point);
      if (blocked(driverUnassigned)) {
        ok(
          `unassigned driver blocked (${driverUnassigned.error.code ?? driverUnassigned.error.message})`
        );
      } else fail("unassigned driver blocked", driverUnassigned.point);
      if (blocked(anonRead)) ok(`anon blocked (${anonRead.error.code ?? anonRead.error.message})`);
      else fail("anon blocked", anonRead.point);
      if (blocked(repeatA) && blocked(repeatB)) ok("repeated customer foreign reads blocked");
      else fail("repeated customer foreign reads blocked", { repeatA, repeatB });
      if (blocked(missing) || (!missing.point && !missing.error)) {
        ok("nonexistent order does not leak GPS", missing.error?.code ?? "empty");
      } else fail("nonexistent order does not leak GPS", missing.point);
      if (badUuid.error && !rowOf(badUuid.data)) ok("malformed UUID rejected", badUuid.error.message);
      else fail("malformed UUID rejected", badUuid.data);
    }

    const { error: deliveryErr, data: delivery } = await admin
      .from("deliveries")
      .insert({
        order_id: ownOrderId,
        driver_id: DRIVER_ROW_ID,
        status: "assigned",
      })
      .select("id")
      .maybeSingle();
    if (deliveryErr || !delivery?.id) {
      fail("assigned driver fixture", deliveryErr?.message ?? "no delivery");
    } else {
      deliveryId = delivery.id;
      await admin.from("orders").update({ driver_id: DRIVER_ROW_ID }).eq("id", ownOrderId);
      const assigned = await readCoords(driver, ownOrderId);
      const trustedAssigned = await readCoords(admin, ownOrderId);
      if (expectOpen) {
        if (leaked(assigned)) {
          ok("assigned driver JWT still reads GPS", `${assigned.point.lat},${assigned.point.lng}`);
        } else fail("assigned driver JWT forensic read", assigned.error?.message);
      } else if (blocked(assigned)) {
        ok(`assigned driver JWT direct RPC blocked (${assigned.error.code ?? assigned.error.message})`);
      } else {
        fail("assigned driver JWT direct RPC blocked", assigned.point);
      }
      if (leaked(trustedAssigned)) {
        ok(
          "service_role still returns assigned-order GPS for driver navigation",
          `${trustedAssigned.point.lat},${trustedAssigned.point.lng}`
        );
      } else {
        fail(
          "service_role still returns assigned-order GPS for driver navigation",
          trustedAssigned.error?.message
        );
      }
    }
  } finally {
    if (deliveryId) await admin.from("deliveries").delete().eq("id", deliveryId);
    await admin.from("orders").update({ driver_id: null }).eq("id", ownOrderId);
    await admin
      .from("merchant_products")
      .update({ stock_qty: stockBefore, is_available: true })
      .eq("id", catalog.id);
    await admin.from("orders").update({ status: "cancelled" }).eq("id", ownOrderId);
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
