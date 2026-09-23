/**
 * Admin subscription activation verification (API-level, no browser).
 * Usage: node --env-file=.env.local scripts/admin-subscription-verify.mjs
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

if (!url || !anon) {
  console.error("Missing Supabase env");
  process.exit(1);
}

const ACCOUNTS = {
  admin: { email: "admin@ajeeb.test", password: "Admin@123" },
  customer: { email: "customer@ajeeb.test", password: "Customer@123" },
};

const MERCHANT2_ID = "b0000000-0000-4000-8000-000000000002";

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

function isCheckoutEligible(merchant) {
  return merchant?.status === "active" && merchant?.is_subscription_active === true;
}

async function readMerchant(client, merchantId) {
  const { data } = await client
    .from("merchants")
    .select("status, is_subscription_active")
    .eq("id", merchantId)
    .maybeSingle();
  return data;
}

async function adminSetSubscription(client, merchantId, active) {
  const { error: merchantUpdateError } = await client
    .from("merchants")
    .update({ is_subscription_active: active })
    .eq("id", merchantId);

  if (merchantUpdateError) {
    return { error: merchantUpdateError.message };
  }

  const { data: existingSub } = await client
    .from("subscriptions")
    .select("id")
    .eq("merchant_id", merchantId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  const subId = existingSub?.id;

  if (active) {
    if (subId) {
      const { error } = await client
        .from("subscriptions")
        .update({
          status: "active",
          renewed_at: new Date().toISOString(),
        })
        .eq("id", subId);
      if (error) return { error: error.message };
    } else {
      const { error } = await client.from("subscriptions").insert({
        merchant_id: merchantId,
        plan: "monthly",
        status: "active",
        price_sar: 100,
      });
      if (error) return { error: error.message };
    }
  } else if (subId) {
    const { error } = await client
      .from("subscriptions")
      .update({ status: "cancelled" })
      .eq("id", subId);
    if (error) return { error: error.message };
  }

  return {};
}

async function main() {
  console.log("Ajeeb admin subscription verification\n");

  const admin = await signIn(ACCOUNTS.admin.email, ACCOUNTS.admin.password);
  const customer = await signIn(ACCOUNTS.customer.email, ACCOUNTS.customer.password);

  const baseline = await readMerchant(admin, MERCHANT2_ID);
  if (!baseline) {
    fail("merchant2 exists");
    process.exit(1);
  }

  await adminSetSubscription(admin, MERCHANT2_ID, false);
  const deactivated = await readMerchant(admin, MERCHANT2_ID);
  if (!isCheckoutEligible(deactivated)) {
    ok("deactivated merchant is checkout-ineligible");
  } else {
    fail("deactivated merchant should be checkout-ineligible", deactivated);
  }

  const customerActivate = await adminSetSubscription(customer, MERCHANT2_ID, true);
  const afterCustomer = await readMerchant(admin, MERCHANT2_ID);
  if (customerActivate.error && !isCheckoutEligible(afterCustomer)) {
    ok("non-admin cannot activate merchant subscription");
  } else if (!isCheckoutEligible(afterCustomer)) {
    ok("merchant subscription remained inactive after non-admin attempt");
  } else {
    fail("non-admin activated merchant subscription", {
      error: customerActivate.error,
      merchant: afterCustomer,
    });
  }

  const adminActivate = await adminSetSubscription(admin, MERCHANT2_ID, true);
  const activated = await readMerchant(admin, MERCHANT2_ID);
  if (!adminActivate.error && isCheckoutEligible(activated)) {
    ok("admin can activate merchant subscription");
    ok("activated merchant is checkout-eligible");
  } else {
    fail("admin activation failed", { adminActivate, activated });
  }

  const { error: subInsertErr } = await customer.from("subscriptions").insert({
    merchant_id: MERCHANT2_ID,
    plan: "monthly",
    status: "active",
    price_sar: 100,
  });
  if (subInsertErr) {
    ok("non-admin cannot insert subscription row");
  } else {
    fail("non-admin inserted subscription row");
  }

  if (baseline.is_subscription_active) {
    await adminSetSubscription(admin, MERCHANT2_ID, true);
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
