/**
 * Live attack + regression for set_order_delivery_location.
 * After the P0 fix, customer JWT must not mutate orders.delivery_location.
 * Usage: node --env-file=.env.local scripts/delivery-location-rpc-verify.mjs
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
const MERCHANT_ID = "b0000000-0000-4000-8000-000000000001";
const ADDRESS_ID = "e0000000-0000-4000-8000-000000000001";
const JEDDAH = { lat: 21.3891, lng: 39.8579 };
const NYC = { lat: 40.7128, lng: -74.006 };

if (!url || !anon || !serviceKey) {
  console.error("Missing Supabase env");
  process.exit(1);
}

let passed = 0;
let failed = 0;
function ok(msg, detail) {
  passed++;
  console.log(`  ✓ ${msg}${detail ? `  (${detail})` : ""}`);
}
function fail(msg, detail) {
  failed++;
  console.error(`  ✗ ${msg}`, detail ?? "");
}

function round6(n) {
  return Math.round(Number(n) * 1e6) / 1e6;
}

async function coords(admin, orderId) {
  const { data, error } = await admin.rpc("get_order_delivery_coordinates", {
    p_order_id: orderId,
  });
  if (error) return { error: error.message };
  const row = Array.isArray(data) ? data[0] : data;
  return { lat: row?.lat, lng: row?.lng };
}

function samePoint(a, b) {
  return (
    a?.lat != null &&
    b?.lat != null &&
    Math.abs(Number(a.lat) - Number(b.lat)) < 0.00001 &&
    Math.abs(Number(a.lng) - Number(b.lng)) < 0.00001
  );
}

function movedTo(point, target) {
  return (
    point?.lat != null &&
    Math.abs(Number(point.lat) - target.lat) < 0.001 &&
    Math.abs(Number(point.lng) - target.lng) < 0.001
  );
}

async function main() {
  console.log("Ajeeb delivery-location RPC verification\n");
  const expectBlocked = process.argv.includes("--expect-blocked");
  const customer = createClient(url, anon);
  const { error: authErr } = await customer.auth.signInWithPassword({
    email: "customer@ajeeb.test",
    password: "Customer@123",
  });
  if (authErr) throw authErr;
  const userId = (await customer.auth.getUser()).data.user?.id;
  const admin = createClient(url, serviceKey);

  const { data: catalog } = await customer
    .from("merchant_products")
    .select("id, stock_qty")
    .eq("merchant_id", MERCHANT_ID)
    .eq("is_available", true)
    .gte("price_sar", 12)
    .gte("stock_qty", 1)
    .limit(1)
    .maybeSingle();
  if (!catalog?.id) throw new Error("no catalog fixture");
  const stockBefore = catalog.stock_qty;

  const { data: placedData, error: placeErr } = await customer.rpc(
    "place_customer_order",
    {
      p_merchant_id: MERCHANT_ID,
      p_address_id: ADDRESS_ID,
      p_items: [{ product_id: catalog.id, quantity: 1 }],
      p_customer_note: "delivery-location-rpc",
      p_idempotency_key: `loc-rpc-${Date.now()}`,
    }
  );
  const placed = Array.isArray(placedData) ? placedData[0] : placedData;
  if (placeErr || !placed?.order_id) {
    fail("place_customer_order", placeErr?.message ?? placedData);
    process.exit(1);
  }
  ok(`placed ${placed.order_number}`, placed.order_id);
  const orderId = placed.order_id;

  const { data: orderRow } = await admin
    .from("orders")
    .select("status, delivery_address_id, delivery_address_text")
    .eq("id", orderId)
    .single();
  const origin = await coords(admin, orderId);
  ok(
    "checkout snapshot stored address coordinates",
    `status=${orderRow.status} lat=${round6(origin.lat)} lng=${round6(origin.lng)} addressId=${orderRow.delivery_address_id}`
  );

  async function tryMove(label, status, point) {
    if (status) {
      await admin.from("orders").update({ status }).eq("id", orderId);
    }
    const before = await coords(admin, orderId);
    const { error } = await customer.rpc("set_order_delivery_location", {
      p_order_id: orderId,
      p_lat: point.lat,
      p_lng: point.lng,
    });
    const after = await coords(admin, orderId);
    const mutated = movedTo(after, point);
    const blocked = Boolean(error) && samePoint(before, after);
    const silent = !error && samePoint(before, after);
    return { label, status: status ?? orderRow.status, error, before, after, mutated, blocked, silent };
  }

  const pendingJeddah = await tryMove("pending + Jeddah", null, JEDDAH);
  const statuses = [
    ["accepted", JEDDAH],
    ["ready_for_pickup", NYC],
    ["out_for_delivery", JEDDAH],
    ["delivered", NYC],
  ];
  const statusResults = [];
  for (const [status, point] of statuses) {
    statusResults.push(await tryMove(`${status} + far GPS`, status, point));
  }

  const { data: foreign } = await admin
    .from("orders")
    .select("id, customer_id")
    .neq("customer_id", userId)
    .limit(1)
    .maybeSingle();
  let foreignResult = null;
  if (foreign?.id) {
    const before = await coords(admin, foreign.id);
    const { error } = await customer.rpc("set_order_delivery_location", {
      p_order_id: foreign.id,
      p_lat: JEDDAH.lat,
      p_lng: JEDDAH.lng,
    });
    const after = await coords(admin, foreign.id);
    foreignResult = {
      error,
      mutated: movedTo(after, JEDDAH),
      same: samePoint(before, after),
      before,
      after,
    };
  }

  const { error: invalidErr } = await customer.rpc("set_order_delivery_location", {
    p_order_id: orderId,
    p_lat: 999,
    p_lng: 999,
  });
  const afterInvalid = await coords(admin, orderId);

  const { error: nullErr } = await customer.rpc("set_order_delivery_location", {
    p_order_id: orderId,
    p_lat: null,
    p_lng: null,
  });

  const [c1, c2] = await Promise.all([
    customer.rpc("set_order_delivery_location", {
      p_order_id: orderId,
      p_lat: JEDDAH.lat,
      p_lng: JEDDAH.lng,
    }),
    customer.rpc("set_order_delivery_location", {
      p_order_id: orderId,
      p_lat: NYC.lat,
      p_lng: NYC.lng,
    }),
  ]);
  const afterConcurrent = await coords(admin, orderId);

  const driverVisible = await coords(admin, orderId);

  console.log("\nAttack outcomes:");
  for (const row of [pendingJeddah, ...statusResults]) {
    console.log(
      `  ${row.label}: error=${row.error?.message ?? "none"} mutated=${row.mutated} blocked=${row.blocked} silent=${row.silent} after=${row.after.lat},${row.after.lng}`
    );
  }
  if (foreignResult) {
    console.log(
      `  foreign order: error=${foreignResult.error?.message ?? "none"} mutated=${foreignResult.mutated} same=${foreignResult.same}`
    );
  } else {
    console.log("  foreign order: no other customer order in DB");
  }
  console.log(
    `  invalid 999,999: error=${invalidErr?.message ?? "none"} after=${afterInvalid.lat},${afterInvalid.lng}`
  );
  console.log(`  null coords: error=${nullErr?.message ?? "none"}`);
  console.log(
    `  concurrent: e1=${c1.error?.message ?? "none"} e2=${c2.error?.message ?? "none"} after=${afterConcurrent.lat},${afterConcurrent.lng}`
  );
  console.log(
    `  driver-visible get_order_delivery_coordinates: ${driverVisible.lat},${driverVisible.lng}`
  );

  if (expectBlocked) {
    const allBlocked = [pendingJeddah, ...statusResults].every((r) => r.blocked && !r.mutated);
    if (allBlocked) ok("customer cannot mutate delivery_location in any tested status");
    else fail("customer cannot mutate delivery_location in any tested status", statusResults.concat(pendingJeddah));

    if (foreignResult) {
      if (!foreignResult.mutated && foreignResult.same) ok("foreign order GPS unchanged");
      else fail("foreign order GPS unchanged", foreignResult);
    }

    if (invalidErr && samePoint(afterInvalid, origin)) {
      ok("invalid coordinates rejected without mutation");
    } else {
      fail("invalid coordinates rejected without mutation", {
        invalidErr: invalidErr?.message,
        afterInvalid,
      });
    }

    if (c1.error && c2.error && samePoint(afterConcurrent, origin)) {
      ok("concurrent customer mutations both rejected");
    } else {
      fail("concurrent customer mutations both rejected", {
        e1: c1.error?.message,
        e2: c2.error?.message,
        afterConcurrent,
      });
    }

    const merchant = createClient(url, anon);
    const { error: merchantAuthErr } = await merchant.auth.signInWithPassword({
      email: "merchant1@ajeeb.test",
      password: "Merchant@123",
    });
    if (merchantAuthErr) {
      fail("merchant session for RPC revoke check", merchantAuthErr.message);
    } else {
      const { error: merchantRpcErr } = await merchant.rpc(
        "set_order_delivery_location",
        { p_order_id: orderId, p_lat: JEDDAH.lat, p_lng: JEDDAH.lng }
      );
      const afterMerchant = await coords(admin, orderId);
      if (merchantRpcErr && samePoint(afterMerchant, origin)) {
        ok(
          `merchant set_order_delivery_location blocked (${merchantRpcErr.code ?? merchantRpcErr.message})`
        );
      } else {
        fail("merchant set_order_delivery_location blocked", {
          merchantRpcErr: merchantRpcErr?.message,
          afterMerchant,
        });
      }
    }

    if (samePoint(driverVisible, origin)) {
      ok("driver-visible coordinates remain checkout snapshot", `${round6(origin.lat)},${round6(origin.lng)}`);
    } else {
      fail("driver-visible coordinates remain checkout snapshot", driverVisible);
    }
  } else {
    if (pendingJeddah.mutated) {
      ok("CONFIRMED pending order GPS can move to Jeddah");
    } else {
      fail("pending mutation (pre-fix expected to succeed)", pendingJeddah);
    }
  }

  await admin
    .from("merchant_products")
    .update({ stock_qty: stockBefore, is_available: true })
    .eq("id", catalog.id);
  await admin.from("orders").update({ status: "cancelled" }).eq("id", orderId);

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
