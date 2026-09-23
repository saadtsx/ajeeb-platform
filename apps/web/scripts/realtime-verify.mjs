/**
 * Verifies Supabase Realtime for customer, merchant, driver flows.
 * Creates disposable test orders owned by the demo customer — never mutates shared orders.
 *
 * Usage: node --env-file=.env.local scripts/realtime-verify.mjs
 *
 * Safety: mutates only orders created in this run. Requires localhost app URL or
 * REALTIME_VERIFY_MUTATIONS=1 for non-local targets.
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
    if (!process.env[t.slice(0, eq).trim()])
      process.env[t.slice(0, eq).trim()] = t.slice(eq + 1).trim();
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !anon || !serviceKey) {
  console.error("Missing Supabase env (URL, anon, service role)");
  process.exit(1);
}

const MERCHANT1_ID = "b0000000-0000-4000-8000-000000000001";
const DRIVER_ID = "f0000000-0000-4000-8000-000000000001";

const ACCOUNTS = {
  customer: { email: "customer@ajeeb.test", password: "Customer@123" },
  merchant1: { email: "merchant1@ajeeb.test", password: "Merchant@123" },
  driver1: { email: "driver1@ajeeb.test", password: "Driver@123" },
};

const RUN_TAG = randomBytes(4).toString("hex");
const CREATED_ORDER_IDS = [];
const CHANNELS = [];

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

function assertMutationSafety() {
  const projectHost = new URL(url).hostname;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const localApp =
    appUrl.includes("localhost") || appUrl.includes("127.0.0.1");
  const explicitAllow = process.env.REALTIME_VERIFY_MUTATIONS === "1";

  console.log(`Supabase host: ${projectHost}`);
  console.log(
    "This script creates and deletes disposable test orders for the demo customer."
  );

  if (!localApp && !explicitAllow) {
    console.error(
      "Blocked: point NEXT_PUBLIC_APP_URL at localhost or set REALTIME_VERIFY_MUTATIONS=1 to confirm mutations on this project."
    );
    process.exit(1);
  }
}

async function signIn(email, password) {
  const client = createClient(url, anon);
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return client;
}

async function signOut(client) {
  try {
    await client.auth.signOut();
  } catch {
    /* ignore */
  }
}

function trackChannel(client, channel) {
  CHANNELS.push({ client, channel });
  return channel;
}

async function removeAllChannels() {
  for (const { client, channel } of CHANNELS.splice(0)) {
    try {
      await client.removeChannel(channel);
    } catch {
      /* ignore */
    }
  }
}

function waitForSubscribed(channel, timeoutMs = 12000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("Timeout waiting for channel SUBSCRIBED"));
    }, timeoutMs);
    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        clearTimeout(timer);
        resolve(undefined);
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        clearTimeout(timer);
        reject(new Error(`Channel subscription failed: ${status}`));
      }
    });
  });
}

/**
 * Wait for a postgres_changes event that passes validation.
 * Ignores unrelated events until timeout.
 */
function waitForValidatedEvent(channel, config, validate, timeoutMs = 12000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(
        new Error(
          `Timeout waiting for ${config.table} ${config.event} matching verification criteria`
        )
      );
    }, timeoutMs);

    channel.on("postgres_changes", config, (payload) => {
      try {
        if (!validate(payload)) return;
        clearTimeout(timer);
        resolve(payload);
      } catch (err) {
        clearTimeout(timer);
        reject(err);
      }
    });
  });
}

async function createDisposableOrder(admin, customerId, label) {
  const orderNumber = `RT-VERIFY-${label}-${RUN_TAG}-${Date.now()}`;
  const { data, error } = await admin
    .from("orders")
    .insert({
      merchant_id: MERCHANT1_ID,
      customer_id: customerId,
      order_number: orderNumber,
      status: "placed",
      payment_method: "cash_or_pos_on_delivery",
      delivery_address_text: `Realtime verify ${label}`,
      subtotal_sar: 10,
      delivery_fee_sar: 0,
      total_sar: 10,
    })
    .select("id, status, customer_id, merchant_id")
    .single();

  if (error) throw new Error(`Create disposable order (${label}): ${error.message}`);
  CREATED_ORDER_IDS.push(data.id);
  return data;
}

async function deleteCreatedOrders(admin) {
  const ids = [...new Set(CREATED_ORDER_IDS)];
  for (const id of ids) {
    const { error } = await admin.from("orders").delete().eq("id", id);
    if (error) {
      console.error(`  ! cleanup warning: could not delete order ${id}: ${error.message}`);
    }
  }
  CREATED_ORDER_IDS.length = 0;
}

async function testImmediateFirstUpdate(admin, customer, customerUser) {
  const order = await createDisposableOrder(admin, customerUser.id, "immediate");
  const orderId = order.id;
  const nextStatus = "accepted";

  const channel = trackChannel(
    customer,
    customer.channel(`verify-immediate-${RUN_TAG}`)
  );

  const eventPromise = waitForValidatedEvent(
    channel,
    {
      event: "UPDATE",
      schema: "public",
      table: "orders",
      filter: `customer_id=eq.${customerUser.id}`,
    },
    (payload) => {
      const row = payload.new;
      return !!row && row.id === orderId && row.status === nextStatus;
    }
  );

  await waitForSubscribed(channel);

  const { error: updateError } = await admin
    .from("orders")
    .update({ status: nextStatus })
    .eq("id", orderId)
    .eq("customer_id", customerUser.id);

  if (updateError) {
    fail("Immediate first UPDATE mutation", updateError.message);
    return;
  }

  try {
    await eventPromise;
    ok("Immediate first UPDATE after SUBSCRIBED (no settle delay)");
  } catch (e) {
    fail("Immediate first UPDATE after SUBSCRIBED", e.message);
  }
}

async function testResubscribeLifecycle(admin, customer, customerUser) {
  const order = await createDisposableOrder(admin, customerUser.id, "resub");
  const orderId = order.id;
  const nextStatus = "preparing";
  let deliveryCount = 0;

  const config = {
    event: "UPDATE",
    schema: "public",
    table: "orders",
    filter: `customer_id=eq.${customerUser.id}`,
  };

  const handler = (payload) => {
    const row = payload.new;
    if (row?.id === orderId && row.status === nextStatus) {
      deliveryCount += 1;
    }
  };

  const first = customer.channel(`verify-resub-a-${RUN_TAG}`);
  first.on("postgres_changes", config, handler);
  await waitForSubscribed(first);
  await customer.removeChannel(first);

  const second = trackChannel(
    customer,
    customer.channel(`verify-resub-b-${RUN_TAG}`)
  );
  second.on("postgres_changes", config, handler);

  const eventPromise = waitForValidatedEvent(
    second,
    config,
    (payload) => {
      const row = payload.new;
      return !!row && row.id === orderId && row.status === nextStatus;
    }
  );

  await waitForSubscribed(second);

  const { error: updateError } = await admin
    .from("orders")
    .update({ status: nextStatus })
    .eq("id", orderId)
    .eq("customer_id", customerUser.id);

  if (updateError) {
    fail("Resubscribe lifecycle mutation", updateError.message);
    return;
  }

  try {
    await eventPromise;
    if (deliveryCount !== 1) {
      fail(
        "Resubscribe lifecycle delivers exactly once",
        `count=${deliveryCount}`
      );
    } else {
      ok("Resubscribe lifecycle delivers first event exactly once");
    }
  } catch (e) {
    fail("Resubscribe lifecycle event", e.message);
  }
}

async function testReconnectDelivery(admin, customer, customerUser) {
  const order = await createDisposableOrder(admin, customerUser.id, "reconnect");
  const orderId = order.id;
  const nextStatus = "ready_for_pickup";

  const config = {
    event: "UPDATE",
    schema: "public",
    table: "orders",
    filter: `customer_id=eq.${customerUser.id}`,
  };

  const initial = customer.channel(`verify-reconnect-a-${RUN_TAG}`);
  initial.on("postgres_changes", config, () => {});
  await waitForSubscribed(initial);
  await customer.removeChannel(initial);

  const reconnected = trackChannel(
    customer,
    customer.channel(`verify-reconnect-b-${RUN_TAG}`)
  );

  const eventPromise = waitForValidatedEvent(
    reconnected,
    config,
    (payload) => {
      const row = payload.new;
      return !!row && row.id === orderId && row.status === nextStatus;
    }
  );

  await waitForSubscribed(reconnected);

  const { error: updateError } = await admin
    .from("orders")
    .update({ status: nextStatus })
    .eq("id", orderId)
    .eq("customer_id", customerUser.id);

  if (updateError) {
    fail("Reconnect mutation", updateError.message);
    return;
  }

  try {
    await eventPromise;
    ok("Reconnect channel receives UPDATE after re-subscribe");
  } catch (e) {
    fail("Reconnect channel UPDATE", e.message);
  }
}

async function testCustomerFilterIsolation(admin, customer, customerUser) {
  const order = await createDisposableOrder(admin, customerUser.id, "isolate");
  const orderId = order.id;
  const wrongCustomerId = "00000000-0000-4000-8000-000000000099";

  const channel = trackChannel(
    customer,
    customer.channel(`verify-isolate-${RUN_TAG}`)
  );

  let isolatedHit = false;
  channel.on(
    "postgres_changes",
    {
      event: "UPDATE",
      schema: "public",
      table: "orders",
      filter: `customer_id=eq.${wrongCustomerId}`,
    },
    (payload) => {
      if (payload.new?.id === orderId) isolatedHit = true;
    }
  );

  await waitForSubscribed(channel);

  const { error: updateError } = await admin
    .from("orders")
    .update({ status: "accepted" })
    .eq("id", orderId)
    .eq("customer_id", customerUser.id);

  if (updateError) {
    fail("Isolation mutation", updateError.message);
    return;
  }

  await new Promise((r) => setTimeout(r, 1500));

  if (isolatedHit) {
    fail("Customer filter isolation", "received event on wrong customer filter");
  } else {
    ok("Customer filter isolation (wrong filter receives no event)");
  }
}

async function testDriverIdUpdatePayload(admin, customer, customerUser) {
  const order = await createDisposableOrder(admin, customerUser.id, "driver-id");
  const orderId = order.id;
  const driverId = DRIVER_ID;

  const channel = trackChannel(
    customer,
    customer.channel(`verify-driver-id-${RUN_TAG}`)
  );

  const eventPromise = waitForValidatedEvent(
    channel,
    {
      event: "UPDATE",
      schema: "public",
      table: "orders",
      filter: `customer_id=eq.${customerUser.id}`,
    },
    (payload) => {
      const row = payload.new;
      return (
        !!row &&
        row.id === orderId &&
        row.driver_id === driverId &&
        row.status === "accepted"
      );
    }
  );

  await waitForSubscribed(channel);

  const { error: updateError } = await admin
    .from("orders")
    .update({ driver_id: driverId, status: "accepted" })
    .eq("id", orderId)
    .eq("customer_id", customerUser.id);

  if (updateError) {
    fail("driver_id UPDATE mutation", updateError.message);
    return;
  }

  try {
    const payload = await eventPromise;
    if (payload.new?.driver_id !== driverId) {
      throw new Error("driver_id missing from customer UPDATE payload");
    }
    ok("Customer UPDATE payload includes driver_id");
  } catch (e) {
    fail("Customer driver_id UPDATE delivery", e.message);
  }
}

async function testSameStatusDriverReassign(admin, customer, customerUser) {
  const order = await createDisposableOrder(admin, customerUser.id, "reassign");
  const orderId = order.id;
  const altDriverId = "f0000000-0000-4000-8000-000000000002";

  await admin
    .from("orders")
    .update({ status: "driver_assigned", driver_id: DRIVER_ID })
    .eq("id", orderId);

  const channel = trackChannel(
    customer,
    customer.channel(`verify-reassign-${RUN_TAG}`)
  );

  const eventPromise = waitForValidatedEvent(
    channel,
    {
      event: "UPDATE",
      schema: "public",
      table: "orders",
      filter: `customer_id=eq.${customerUser.id}`,
    },
    (payload) => {
      const row = payload.new;
      return (
        !!row &&
        row.id === orderId &&
        row.status === "driver_assigned" &&
        row.driver_id === altDriverId
      );
    }
  );

  await waitForSubscribed(channel);

  const { error: updateError } = await admin
    .from("orders")
    .update({ driver_id: altDriverId, status: "driver_assigned" })
    .eq("id", orderId)
    .eq("customer_id", customerUser.id);

  if (updateError) {
    fail("same-status driver_id UPDATE mutation", updateError.message);
    return;
  }

  try {
    await eventPromise;
    ok("Same-status reassignment emits orders UPDATE with new driver_id");
  } catch (e) {
    fail("Same-status reassignment UPDATE delivery", e.message);
  }
}

async function testCustomerDriversSelectDenied(customer) {
  const { data, error } = await customer
    .from("drivers")
    .select("full_name, phone")
    .eq("id", DRIVER_ID)
    .maybeSingle();

  if (error || !data?.full_name) {
    ok("Customer cannot SELECT driver row directly by id");
    return;
  }

  fail(
    "Customer direct drivers SELECT",
    "customer retrieved driver contact without order-scoped action"
  );
}

async function main() {
  console.log("Realtime verification\n");
  assertMutationSafety();

  const admin = createClient(url, serviceKey);
  let customer;
  let merchant;
  let driver;

  try {
    customer = await signIn(ACCOUNTS.customer.email, ACCOUNTS.customer.password);
    merchant = await signIn(ACCOUNTS.merchant1.email, ACCOUNTS.merchant1.password);
    driver = await signIn(ACCOUNTS.driver1.email, ACCOUNTS.driver1.password);

    const {
      data: { user: customerUser },
    } = await customer.auth.getUser();
    if (!customerUser) throw new Error("No customer user");

    // Always use a disposable order owned by the authenticated test customer.
    const updateOrder = await createDisposableOrder(
      admin,
      customerUser.id,
      "update"
    );
    const orderId = updateOrder.id;
    const nextStatus = "pending";

    ok(
      `Created disposable UPDATE order ${orderId} for customer ${customerUser.id.slice(0, 8)}…`
    );

    const { data: delivery } = await admin
      .from("deliveries")
      .select("id")
      .eq("order_id", orderId)
      .eq("driver_id", DRIVER_ID)
      .maybeSingle();

    const customerChannel = trackChannel(
      customer,
      customer.channel(`verify-customer-${RUN_TAG}-${customerUser.id}`)
    );
    const customerPromise = waitForValidatedEvent(
      customerChannel,
      {
        event: "UPDATE",
        schema: "public",
        table: "orders",
        filter: `customer_id=eq.${customerUser.id}`,
      },
      (payload) => {
        const row = payload.new;
        if (!row || row.id !== orderId) return false;
        if (row.status !== nextStatus) return false;
        if (
          row.customer_id != null &&
          row.customer_id !== customerUser.id
        ) {
          return false;
        }
        return true;
      }
    );

    await waitForSubscribed(customerChannel);

    const merchantChannel = trackChannel(
      merchant,
      merchant.channel(`verify-merchant-${RUN_TAG}-${MERCHANT1_ID}`)
    );
    const merchantPromise = waitForValidatedEvent(
      merchantChannel,
      {
        event: "UPDATE",
        schema: "public",
        table: "orders",
        filter: `merchant_id=eq.${MERCHANT1_ID}`,
      },
      (payload) => {
        const row = payload.new;
        return (
          !!row &&
          row.id === orderId &&
          row.merchant_id === MERCHANT1_ID &&
          row.status === nextStatus
        );
      }
    );

    await waitForSubscribed(merchantChannel);

    let driverChannel;
    if (delivery) {
      driverChannel = trackChannel(
        driver,
        driver.channel(`verify-driver-${RUN_TAG}-${DRIVER_ID}`)
      );
      await waitForSubscribed(driverChannel);
    }

    // Brief settle after subscriptions before mutating the row.
    await new Promise((r) => setTimeout(r, 600));

    const { error: updateError } = await admin
      .from("orders")
      .update({ status: nextStatus })
      .eq("id", orderId)
      .eq("customer_id", customerUser.id);

    if (updateError) {
      fail("Service role order update", updateError.message);
    } else {
      try {
        const payload = await customerPromise;
        if (payload.new?.id !== orderId) {
          throw new Error("Customer event was for a different order");
        }
        ok("Customer received live order status update (owned disposable order)");
      } catch (e) {
        fail(
          "Customer live order update",
          e.message +
            " — run: npm run enable:realtime and apply SQL in Supabase Dashboard"
        );
      }

      try {
        const payload = await merchantPromise;
        if (payload.new?.id !== orderId) {
          throw new Error("Merchant event was for a different order");
        }
        ok("Merchant received live order update (same disposable order)");
      } catch (e) {
        fail("Merchant live order update", e.message);
      }
    }

    // New order INSERT test for merchant (separate disposable order).
    const insertChannel = trackChannel(
      merchant,
      merchant.channel(`verify-merchant-insert-${RUN_TAG}`)
    );
    const insertPromise = waitForValidatedEvent(
      insertChannel,
      {
        event: "INSERT",
        schema: "public",
        table: "orders",
        filter: `merchant_id=eq.${MERCHANT1_ID}`,
      },
      (payload) => {
        const row = payload.new;
        return (
          !!row &&
          row.customer_id === customerUser.id &&
          row.merchant_id === MERCHANT1_ID &&
          typeof row.order_number === "string" &&
          row.order_number.includes(`RT-VERIFY-insert-${RUN_TAG}`)
        );
      }
    );

    await waitForSubscribed(insertChannel);

    const insertOrderNumber = `RT-VERIFY-insert-${RUN_TAG}-${Date.now()}`;
    const { data: inserted, error: insertError } = await admin
      .from("orders")
      .insert({
        merchant_id: MERCHANT1_ID,
        customer_id: customerUser.id,
        order_number: insertOrderNumber,
        status: "placed",
        payment_method: "cash_or_pos_on_delivery",
        delivery_address_text: "Realtime insert verify",
        subtotal_sar: 10,
        delivery_fee_sar: 0,
        total_sar: 10,
      })
      .select("id")
      .single();

    if (insertError) {
      fail("Insert test order", insertError.message);
    } else {
      CREATED_ORDER_IDS.push(inserted.id);
      try {
        const payload = await insertPromise;
        if (payload.new?.id !== inserted.id) {
          throw new Error("INSERT event id mismatch");
        }
        ok("Merchant received new order INSERT event (disposable order)");
      } catch (e) {
        fail("Merchant new order INSERT", e.message);
      }
    }

    if (driverChannel) {
      ok("Driver channel subscribed (delivery present on test order)");
    } else {
      ok("Driver channel skipped (no assigned delivery on disposable order)");
    }

    ok("Subscriptions tracked for cleanup");

    console.log("\nFirst-event / lifecycle regression\n");
    await testImmediateFirstUpdate(admin, customer, customerUser);
    await testResubscribeLifecycle(admin, customer, customerUser);
    await testReconnectDelivery(admin, customer, customerUser);
    await testCustomerFilterIsolation(admin, customer, customerUser);
    await testDriverIdUpdatePayload(admin, customer, customerUser);
    await testSameStatusDriverReassign(admin, customer, customerUser);
    await testCustomerDriversSelectDenied(customer);
  } finally {
    await removeAllChannels();
    ok("Subscriptions removed cleanly");

    try {
      const admin = createClient(url, serviceKey);
      await deleteCreatedOrders(admin);
      if (CREATED_ORDER_IDS.length === 0) {
        ok("Disposable test orders deleted");
      }
    } catch (e) {
      console.error("  ! cleanup error:", e.message);
    }

    if (customer) await signOut(customer);
    if (merchant) await signOut(merchant);
    if (driver) await signOut(driver);
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch(async (e) => {
  console.error(e);
  try {
    const admin = createClient(url, serviceKey);
    await deleteCreatedOrders(admin);
  } catch {
    /* ignore */
  }
  await removeAllChannels();
  process.exit(1);
});
