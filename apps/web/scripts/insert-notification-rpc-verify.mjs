/**
 * Live attack + regression for insert_notification(p_user_id).
 *
 * Forensic: a customer JWT must not create a notification for an arbitrary
 * recipient. After the fix, client EXECUTE is revoked / auth.uid() callers
 * raise not_authorized. Trusted server actions use service_role.
 *
 * Usage:
 *   node --env-file=.env.local scripts/insert-notification-rpc-verify.mjs
 *   node --env-file=.env.local scripts/insert-notification-rpc-verify.mjs --expect-open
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

if (!url || !anon || !serviceKey) {
  console.error("Missing Supabase env");
  process.exit(1);
}

const CUSTOMER = { email: "customer@ajeeb.test", password: "Customer@123" };
const MERCHANT = { email: "merchant1@ajeeb.test", password: "Merchant@123" };
const DRIVER = { email: "driver1@ajeeb.test", password: "Driver@123" };
const OTHER_CUSTOMER_ID = "efa279b2-a44e-41ab-940c-375f0ecc77bc";
const MERCHANT_USER_ID = "a0000000-0000-4000-8000-000000000002";
const DRIVER_USER_ID = "a0000000-0000-4000-8000-000000000005";
const MERCHANT_ID = "b0000000-0000-4000-8000-000000000001";
const ADDRESS_ID = "e0000000-0000-4000-8000-000000000001";
const MARKER = `forged-notify-${Date.now()}`;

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

async function signIn(email, password) {
  const client = createClient(url, anon);
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`${email}: ${error.message}`);
  return client;
}

async function invokeInsert(client, p_user_id, title, body) {
  return client.rpc("insert_notification", {
    p_user_id,
    p_title: title,
    p_body: body,
    p_data: { audit: true, marker: MARKER },
  });
}

async function main() {
  console.log(
    `Ajeeb insert_notification RPC verification (${expectOpen ? "expect OPEN / forensic" : "expect BLOCKED"})\n`
  );

  const admin = createClient(url, serviceKey);
  const customer = await signIn(CUSTOMER.email, CUSTOMER.password);
  const customerId = (await customer.auth.getUser()).data.user?.id;
  if (!customerId) {
    fail("customer session", "no user id");
    process.exit(1);
  }

  const cleanupIds = [];
  const attacks = [
    { name: "customer → self", actor: customer, target: customerId },
    { name: "customer → other customer", actor: customer, target: OTHER_CUSTOMER_ID },
    { name: "customer → merchant owner", actor: customer, target: MERCHANT_USER_ID },
    { name: "customer → driver", actor: customer, target: DRIVER_USER_ID },
    {
      name: "customer → missing recipient",
      actor: customer,
      target: "00000000-0000-4000-8000-000000000000",
    },
  ];

  try {
    for (const attack of attacks) {
      const { data, error } = await invokeInsert(
        attack.actor,
        attack.target,
        MARKER,
        attack.name
      );
      const noteId = typeof data === "string" ? data : data ?? null;
      let row = null;
      if (noteId) {
        const { data: found } = await admin
          .from("notifications")
          .select("id, user_id, title, body, data")
          .eq("id", noteId)
          .maybeSingle();
        row = found;
        if (found?.id) cleanupIds.push(found.id);
      }

      const wrote =
        Boolean(noteId) &&
        !error &&
        row?.id &&
        row.user_id === attack.target &&
        row.title === MARKER;

      if (expectOpen) {
        if (attack.name.includes("missing recipient")) {
          if (error && !wrote) {
            ok(`${attack.name} rejected by FK/constraint`, error.message);
          } else {
            fail(`${attack.name} should fail for unknown user`, { data, error, row });
          }
        } else if (wrote) {
          ok(`${attack.name} wrote row (CONFIRMED abuse)`, noteId);
        } else {
          fail(`${attack.name} expected to write in forensic mode`, {
            data,
            error: error?.message,
            row,
          });
        }
      } else if (wrote) {
        fail(`${attack.name} blocked`, noteId);
      } else if (error) {
        ok(`${attack.name} blocked (${error.code ?? error.message})`);
      } else {
        fail(`${attack.name} blocked`, "empty success");
      }
    }

    const { data: d1, error: e1 } = await invokeInsert(
      customer,
      MERCHANT_USER_ID,
      MARKER,
      "repeat-1"
    );
    const { data: d2, error: e2 } = await invokeInsert(
      customer,
      MERCHANT_USER_ID,
      MARKER,
      "repeat-2"
    );
    for (const id of [d1, d2]) {
      if (typeof id === "string") cleanupIds.push(id);
    }
    if (expectOpen) {
      if (d1 && d2 && d1 !== d2 && !e1 && !e2) {
        ok("repeated customer sends created distinct rows", `${d1},${d2}`);
      } else {
        fail("repeated customer sends created distinct rows", { d1, d2, e1, e2 });
      }
    } else if (e1 && e2 && !d1 && !d2) {
      ok(
        `repeated customer sends blocked (${e1.code ?? e1.message}, ${e2.code ?? e2.message})`
      );
    } else {
      fail("repeated customer sends blocked", { d1, d2, e1: e1?.message, e2: e2?.message });
    }

    const merchant = await signIn(MERCHANT.email, MERCHANT.password);
    const { data: mNote, error: mErr } = await invokeInsert(
      merchant,
      customerId,
      MARKER,
      "merchant → unrelated customer"
    );
    if (typeof mNote === "string") cleanupIds.push(mNote);
    if (expectOpen) {
      if (mNote && !mErr) ok("merchant JWT → customer wrote (unauthz recipient)", mNote);
      else fail("merchant JWT forensic write", mErr?.message);
    } else if (mErr && !mNote) {
      ok(`merchant JWT → arbitrary customer blocked (${mErr.code ?? mErr.message})`);
    } else {
      fail("merchant JWT → arbitrary customer blocked", mNote ?? "empty");
    }

    const driver = await signIn(DRIVER.email, DRIVER.password);
    const { data: drNote, error: drErr } = await invokeInsert(
      driver,
      customerId,
      MARKER,
      "driver → unrelated customer"
    );
    if (typeof drNote === "string") cleanupIds.push(drNote);
    if (expectOpen) {
      if (drNote && !drErr) ok("driver JWT → customer wrote (unauthz recipient)", drNote);
      else fail("driver JWT forensic write", drErr?.message);
    } else if (drErr && !drNote) {
      ok(`driver JWT → arbitrary customer blocked (${drErr.code ?? drErr.message})`);
    } else {
      fail("driver JWT → arbitrary customer blocked", drNote ?? "empty");
    }

    const { error: staleErr, data: staleData } = await createClient(url, anon).rpc(
      "insert_notification",
      {
        p_user_id: customerId,
        p_title: MARKER,
        p_body: "anon",
        p_data: { audit: true },
      }
    );
    if (typeof staleData === "string") cleanupIds.push(staleData);
    if (expectOpen) {
      ok(
        `anon invoke recorded (${staleErr?.code ?? staleErr?.message ?? staleData ?? "empty"})`
      );
    } else if (staleErr && !staleData) {
      ok(`anon/unauthenticated invoke blocked (${staleErr.code ?? staleErr.message})`);
    } else {
      fail("anon/unauthenticated invoke blocked", staleData ?? "empty success");
    }

    const { data: trustedId, error: trustedErr } = await admin.rpc(
      "insert_notification",
      {
        p_user_id: customerId,
        p_title: MARKER,
        p_body: "service-role trusted insert",
        p_data: { audit: true, trusted: true },
      }
    );
    if (typeof trustedId === "string") cleanupIds.push(trustedId);
    if (trustedErr || !trustedId) {
      fail("service_role insert_notification still works", trustedErr?.message);
    } else {
      const { data: trustedRow } = await admin
        .from("notifications")
        .select("id, user_id, title, body")
        .eq("id", trustedId)
        .maybeSingle();
      if (trustedRow?.user_id === customerId && trustedRow.title === MARKER) {
        ok("service_role insert_notification still works", trustedId);
      } else {
        fail("service_role insert_notification still works", trustedRow);
      }

      const { data: customerFeed } = await customer
        .from("notifications")
        .select("id, title, body")
        .eq("id", trustedId)
        .maybeSingle();
      if (customerFeed?.id === trustedId) {
        ok("recipient can SELECT own trusted notification via RLS");
      } else {
        fail("recipient can SELECT own trusted notification via RLS", customerFeed);
      }

      const { data: merchantFeed } = await merchant
        .from("notifications")
        .select("id")
        .eq("id", trustedId)
        .maybeSingle();
      if (merchantFeed?.id) {
        fail("merchant cannot SELECT another user's notification", merchantFeed.id);
      } else {
        ok("merchant cannot SELECT another user's notification");
      }
    }

    if (!expectOpen) {
      const { data: catalog } = await customer
        .from("merchant_products")
        .select("id")
        .eq("merchant_id", MERCHANT_ID)
        .eq("is_available", true)
        .gte("price_sar", 12)
        .gte("stock_qty", 3)
        .limit(1)
        .maybeSingle();
      if (!catalog?.id) {
        fail("order-insert trigger notifies merchant", "no in-stock product");
      } else {
        const { data: placedData, error: placeErr } = await customer.rpc(
          "place_customer_order",
          {
            p_merchant_id: MERCHANT_ID,
            p_address_id: ADDRESS_ID,
            p_items: [{ product_id: catalog.id, quantity: 3 }],
            p_customer_note: `notify-trigger-${MARKER}`,
            p_idempotency_key: `notify-trigger-${Date.now()}`,
          }
        );
        const placed = Array.isArray(placedData) ? placedData[0] : placedData;
        if (placeErr || !placed?.order_id) {
          fail("order-insert trigger notifies merchant", placeErr?.message ?? placedData);
        } else {
          const { data: merchantNote } = await admin
            .from("notifications")
            .select("id, user_id, title")
            .eq("user_id", MERCHANT_USER_ID)
            .filter("data->>order_id", "eq", placed.order_id)
            .maybeSingle();
          if (merchantNote?.id && merchantNote.user_id === MERCHANT_USER_ID) {
            ok(
              "order-insert trigger notifies merchant",
              `${placed.order_number ?? placed.order_id}`
            );
          } else {
            fail("order-insert trigger notifies merchant", merchantNote);
          }
        }
      }
    }

    const { error: tableInsertErr, data: tableInsert } = await customer
      .from("notifications")
      .insert({
        user_id: MERCHANT_USER_ID,
        channel: "in_app",
        title: MARKER,
        body: "direct table insert",
      })
      .select("id")
      .maybeSingle();
    if (tableInsert?.id) {
      cleanupIds.push(tableInsert.id);
      fail("customer direct notifications INSERT still blocked", tableInsert.id);
    } else if (tableInsertErr) {
      ok(
        `customer direct notifications INSERT blocked (${tableInsertErr.code ?? tableInsertErr.message})`
      );
    } else {
      fail("customer direct notifications INSERT blocked", "empty success");
    }
  } finally {
    if (cleanupIds.length) {
      await admin.from("notifications").delete().in("id", cleanupIds);
    }
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
