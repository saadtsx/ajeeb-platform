/**
 * Integration verification for transfer_delivery_atomic RPC.
 * Creates disposable orders — never mutates shared demo orders.
 *
 * Usage: node --env-file=.env.local scripts/delivery-transfer-rpc-verify.mjs
 *
 * Requires migration 00024_transfer_delivery_atomic.sql applied on the target DB.
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync, existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";
import { randomBytes } from "crypto";

const __dirname = dirname(fileURLToPath(import.meta.url));
const envPath = resolve(__dirname, "../.env.local");
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("#")) continue;
    const eq = t.indexOf("=");
    if (eq === -1) continue;
    const key = t.slice(0, eq).trim();
    if (!process.env[key]) process.env[key] = t.slice(eq + 1).trim();
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const MERCHANT1_ID = "b0000000-0000-4000-8000-000000000001";
const DRIVER1_ID = "f0000000-0000-4000-8000-000000000001";
const DRIVER2_ID = "f0000000-0000-4000-8000-000000000002";

const ACCOUNTS = {
  merchant1: { email: "merchant1@ajeeb.test", password: "Merchant@123" },
  customer: { email: "customer@ajeeb.test", password: "Customer@123" },
};

const RUN_TAG = randomBytes(4).toString("hex");
const CREATED_ORDER_IDS = [];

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
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`${email}: ${error.message}`);
  return client;
}

async function rpcExists(admin) {
  const { error } = await admin.rpc("transfer_delivery_atomic", {
    p_order_id: "00000000-0000-4000-8000-000000000099",
    p_new_driver_id: DRIVER2_ID,
    p_expected_delivery_id: "00000000-0000-4000-8000-000000000098",
    p_expected_current_driver_id: DRIVER1_ID,
    p_history_note: "probe",
  });
  if (!error) return true;
  const msg = error.message ?? "";
  if (msg.includes("Could not find the function") || msg.includes("does not exist")) {
    return false;
  }
  return true;
}

async function createTransferFixture(admin, label) {
  const customerUser = (
    await admin.auth.admin.listUsers({ page: 1, perPage: 200 })
  ).data.users.find((u) => u.email === ACCOUNTS.customer.email);

  if (!customerUser?.id) {
    throw new Error("Demo customer user not found");
  }

  const orderNumber = `XFER-${label}-${RUN_TAG}-${Date.now()}`;
  const { data: order, error: orderError } = await admin
    .from("orders")
    .insert({
      merchant_id: MERCHANT1_ID,
      customer_id: customerUser.id,
      order_number: orderNumber,
      status: "driver_assigned",
      payment_method: "cash_or_pos_on_delivery",
      delivery_address_text: `Transfer verify ${label}`,
      subtotal_sar: 10,
      delivery_fee_sar: 0,
      total_sar: 10,
      driver_id: DRIVER1_ID,
    })
    .select("id")
    .single();

  if (orderError) throw new Error(`Create order (${label}): ${orderError.message}`);

  const { data: delivery, error: deliveryError } = await admin
    .from("deliveries")
    .insert({
      order_id: order.id,
      driver_id: DRIVER1_ID,
      status: "assigned",
      assigned_at: new Date().toISOString(),
    })
    .select("id, created_at")
    .single();

  if (deliveryError) {
    throw new Error(`Create delivery (${label}): ${deliveryError.message}`);
  }

  CREATED_ORDER_IDS.push(order.id);
  return { orderId: order.id, deliveryId: delivery.id, createdAt: delivery.created_at };
}

async function deleteCreatedOrders(admin) {
  for (const id of [...new Set(CREATED_ORDER_IDS)]) {
    const { error } = await admin.from("orders").delete().eq("id", id);
    if (error) {
      console.error(`  ! cleanup warning: could not delete order ${id}: ${error.message}`);
    }
  }
  CREATED_ORDER_IDS.length = 0;
}

async function countHistory(admin, orderId, status) {
  const { count, error } = await admin
    .from("order_status_history")
    .select("id", { count: "exact", head: true })
    .eq("order_id", orderId)
    .eq("status", status);
  if (error) throw new Error(error.message);
  return count ?? 0;
}

async function testAtomicSuccess(admin, merchant) {
  const { orderId, deliveryId, createdAt } = await createTransferFixture(
    admin,
    "success"
  );
  const historyBefore = await countHistory(admin, orderId, "driver_assigned");

  const { data, error } = await merchant.rpc("transfer_delivery_atomic", {
    p_order_id: orderId,
    p_new_driver_id: DRIVER2_ID,
    p_expected_delivery_id: deliveryId,
    p_expected_current_driver_id: DRIVER1_ID,
    p_history_note: "RPC verify transfer",
  });

  if (error) {
    fail("atomic transfer RPC succeeds", error.message);
    return;
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row || row.delivery_id !== deliveryId || row.new_driver_id !== DRIVER2_ID) {
    fail("RPC returns preserved delivery identity", JSON.stringify(row));
    return;
  }
  ok("atomic transfer RPC succeeds with preserved delivery id");

  const { data: delivery, error: delErr } = await admin
    .from("deliveries")
    .select("id, driver_id, status, created_at")
    .eq("order_id", orderId)
    .single();

  if (delErr || !delivery) {
    fail("exactly one delivery row remains", delErr?.message);
    return;
  }

  if (delivery.id !== deliveryId) {
    fail("delivery primary key preserved", `${delivery.id} !== ${deliveryId}`);
  } else {
    ok("delivery primary key preserved");
  }

  if (delivery.driver_id !== DRIVER2_ID) {
    fail("delivery.driver_id updated", delivery.driver_id);
  } else {
    ok("delivery.driver_id matches new driver");
  }

  if (delivery.created_at !== createdAt) {
    fail("delivery.created_at preserved", `${delivery.created_at} !== ${createdAt}`);
  } else {
    ok("delivery.created_at preserved");
  }

  const { data: order, error: orderErr } = await admin
    .from("orders")
    .select("driver_id, status")
    .eq("id", orderId)
    .single();

  if (orderErr || !order) {
    fail("order row readable after transfer", orderErr?.message);
    return;
  }

  if (order.driver_id !== DRIVER2_ID || order.status !== "driver_assigned") {
    fail("orders.driver_id/status synchronized", JSON.stringify(order));
  } else {
    ok("orders.driver_id and status synchronized");
  }

  const historyAfter = await countHistory(admin, orderId, "driver_assigned");
  if (historyAfter !== historyBefore + 1) {
    fail("exactly one new history row inserted", `${historyBefore} -> ${historyAfter}`);
  } else {
    ok("exactly one new history row inserted");
  }

  const { count: deliveryCount } = await admin
    .from("deliveries")
    .select("id", { count: "exact", head: true })
    .eq("order_id", orderId);

  if (deliveryCount !== 1) {
    fail("no duplicate delivery rows", String(deliveryCount));
  } else {
    ok("no duplicate delivery rows");
  }
}

async function testProofRejection(admin, merchant) {
  const { orderId, deliveryId } = await createTransferFixture(admin, "proof");
  const { error: proofErr } = await admin
    .from("deliveries")
    .update({ proof_image_url: `${deliveryId}/blocked.jpg` })
    .eq("id", deliveryId);

  if (proofErr) {
    fail("seed proof_image_url for rejection test", proofErr.message);
    return;
  }

  const { error } = await merchant.rpc("transfer_delivery_atomic", {
    p_order_id: orderId,
    p_new_driver_id: DRIVER2_ID,
    p_expected_delivery_id: deliveryId,
    p_expected_current_driver_id: DRIVER1_ID,
  });

  if (!error || !error.message.includes("proof_exists")) {
    fail("transfer rejected when proof exists", error?.message ?? "no error");
    return;
  }
  ok("transfer rejected when proof_image_url exists");

  const { data: delivery } = await admin
    .from("deliveries")
    .select("driver_id, proof_image_url")
    .eq("id", deliveryId)
    .single();

  if (delivery?.driver_id !== DRIVER1_ID) {
    fail("proof rejection rolls back driver assignment", delivery?.driver_id);
  } else {
    ok("proof rejection leaves delivery assigned to previous driver");
  }
}

async function testStaleConcurrency(admin, merchant) {
  const { orderId, deliveryId } = await createTransferFixture(admin, "stale");

  const first = await merchant.rpc("transfer_delivery_atomic", {
    p_order_id: orderId,
    p_new_driver_id: DRIVER2_ID,
    p_expected_delivery_id: deliveryId,
    p_expected_current_driver_id: DRIVER1_ID,
    p_history_note: "first transfer",
  });

  if (first.error) {
    fail("first concurrent transfer succeeds", first.error.message);
    return;
  }
  ok("first concurrent transfer succeeds");

  const second = await merchant.rpc("transfer_delivery_atomic", {
    p_order_id: orderId,
    p_new_driver_id: DRIVER1_ID,
    p_expected_delivery_id: deliveryId,
    p_expected_current_driver_id: DRIVER1_ID,
    p_history_note: "stale transfer",
  });

  if (!second.error || !second.error.message.includes("driver_changed")) {
    fail("stale transfer rejected with driver_changed", second.error?.message ?? "no error");
    return;
  }
  ok("stale transfer rejected with driver_changed");

  const { data: delivery } = await admin
    .from("deliveries")
    .select("driver_id")
    .eq("id", deliveryId)
    .single();

  if (delivery?.driver_id !== DRIVER2_ID) {
    fail("stale request does not revert successful transfer", delivery?.driver_id);
  } else {
    ok("stale request does not revert successful transfer");
  }
}

async function testCustomerDenied(admin) {
  const { orderId, deliveryId } = await createTransferFixture(admin, "auth");
  const customer = await signIn(ACCOUNTS.customer.email, ACCOUNTS.customer.password);

  const { error } = await customer.rpc("transfer_delivery_atomic", {
    p_order_id: orderId,
    p_new_driver_id: DRIVER2_ID,
    p_expected_delivery_id: deliveryId,
    p_expected_current_driver_id: DRIVER1_ID,
  });

  if (!error || !error.message.includes("not_authorized")) {
    fail("customer cannot call transfer RPC", error?.message ?? "no error");
    return;
  }
  ok("customer cannot call transfer RPC");

  await customer.auth.signOut();
}

async function main() {
  console.log("Delivery transfer RPC integration verification\n");

  if (!url || !anon || !serviceKey) {
    console.error("Missing Supabase env (URL, anon, service role)");
    process.exit(1);
  }

  const admin = createClient(url, serviceKey);
  const rpcReady = await rpcExists(admin);
  if (!rpcReady) {
    console.error(
      "Blocked: transfer_delivery_atomic RPC not found. Apply migration 00024_transfer_delivery_atomic.sql first."
    );
    process.exit(1);
  }
  ok("transfer_delivery_atomic RPC exists");

  const merchant = await signIn(ACCOUNTS.merchant1.email, ACCOUNTS.merchant1.password);

  try {
    await testAtomicSuccess(admin, merchant);
    await testProofRejection(admin, merchant);
    await testStaleConcurrency(admin, merchant);
    await testCustomerDenied(admin);
  } finally {
    await deleteCreatedOrders(admin);
    await merchant.auth.signOut();
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
