/**
 * Driver table RLS security verification.
 * Usage: node --env-file=.env.local scripts/driver-rls-security-verify.mjs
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
    const key = t.slice(0, eq).trim();
    if (!process.env[key]) process.env[key] = t.slice(eq + 1).trim();
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const EXPECTED_HOST = "krcbaavjzmycnukadaap.supabase.co";
const DRIVER_ID = "f0000000-0000-4000-8000-000000000001";
const ALT_DRIVER_ID = "f0000000-0000-4000-8000-000000000002";
const MERCHANT_ID = "b0000000-0000-4000-8000-000000000001";
const CUSTOMER_ID = "a0000000-0000-4000-8000-000000000001";

const ACCOUNTS = {
  customer: { email: "customer@ajeeb.test", password: "Customer@123" },
  driver: { email: "driver1@ajeeb.test", password: "Driver@123" },
  merchant: { email: "merchant1@ajeeb.test", password: "Merchant@123" },
  admin: { email: "admin@ajeeb.test", password: "Admin@123" },
};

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

function assertDevTarget() {
  if (!url || !anon || !serviceKey) {
    console.error("Missing Supabase env");
    process.exit(1);
  }
  const host = new URL(url).host;
  if (host !== EXPECTED_HOST) {
    console.error(`Refusing to run: expected ${EXPECTED_HOST}, got ${host}`);
    process.exit(1);
  }
}

async function signIn({ email, password }) {
  const client = createClient(url, anon);
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`${email}: ${error.message}`);
  return client;
}

async function readRole(client) {
  const userId = (await client.auth.getUser()).data.user?.id;
  const { data } = await client.from("users").select("role").eq("id", userId).single();
  return data?.role ?? null;
}

function hasContactLeak(row) {
  return Boolean(row?.full_name || row?.phone);
}

async function main() {
  console.log("Driver RLS security verification\n");
  assertDevTarget();
  console.log(`Target: ${new URL(url).host}\n`);

  const anonClient = createClient(url, anon);
  const adminClient = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const customer = await signIn(ACCOUNTS.customer);
  const customerRole = await readRole(customer);
  if (customerRole !== "customer") {
    fail("customer role", customerRole);
  } else {
    ok("customer authenticated as customer role");
  }

  const { data: customerDriver, error: customerDriverErr } = await customer
    .from("drivers")
    .select("id, full_name, phone")
    .eq("id", DRIVER_ID)
    .maybeSingle();

  if (customerDriverErr || !hasContactLeak(customerDriver)) {
    ok("customer direct drivers SELECT denied");
  } else {
    fail("customer direct drivers SELECT denied", "driver contact returned");
  }

  const { data: customerOrders, error: customerOrdersErr } = await customer
    .from("orders")
    .select("id, status")
    .eq("customer_id", CUSTOMER_ID)
    .limit(1);

  if (customerOrdersErr) {
    fail("customer orders query", customerOrdersErr.message);
  } else {
    ok("customer orders query still works");
  }

  const driver = await signIn(ACCOUNTS.driver);
  const { data: ownDriver, error: ownDriverErr } = await driver
    .from("drivers")
    .select("id, full_name, phone")
    .eq("id", DRIVER_ID)
    .maybeSingle();

  if (!ownDriverErr && ownDriver?.id === DRIVER_ID && ownDriver?.full_name) {
    ok("driver can read own driver row");
  } else {
    fail("driver own-row access", ownDriverErr?.message ?? "no row");
  }

  const { data: foreignDriver, error: foreignDriverErr } = await driver
    .from("drivers")
    .select("id, full_name, phone")
    .eq("id", ALT_DRIVER_ID)
    .maybeSingle();

  if (foreignDriverErr || !hasContactLeak(foreignDriver)) {
    ok("driver cannot read unrelated driver row");
  } else {
    fail("driver unrelated-row isolation", "foreign driver returned");
  }

  const merchant = await signIn(ACCOUNTS.merchant);
  const { data: linkedDriver, error: linkedDriverErr } = await merchant
    .from("drivers")
    .select("id, full_name")
    .eq("id", DRIVER_ID)
    .maybeSingle();

  if (!linkedDriverErr && linkedDriver?.id === DRIVER_ID) {
    ok("merchant can read linked driver");
  } else {
    fail("merchant linked-driver access", linkedDriverErr?.message ?? "no row");
  }

  const admin = await signIn(ACCOUNTS.admin);
  const { data: adminDrivers, error: adminDriversErr } = await admin
    .from("drivers")
    .select("id")
    .limit(1);

  if (!adminDriversErr && Array.isArray(adminDrivers) && adminDrivers.length > 0) {
    ok("admin can read drivers");
  } else {
    fail("admin drivers access", adminDriversErr?.message ?? "no rows");
  }

  const { data: anonDriver, error: anonDriverErr } = await anonClient
    .from("drivers")
    .select("id, full_name, phone")
    .eq("id", DRIVER_ID)
    .maybeSingle();

  if (anonDriverErr || !hasContactLeak(anonDriver)) {
    ok("anonymous drivers SELECT denied");
  } else {
    fail("anonymous drivers SELECT denied", "driver row returned");
  }

  const { data: serviceDriver, error: serviceDriverErr } = await adminClient
    .from("drivers")
    .select("id, full_name, phone")
    .eq("id", DRIVER_ID)
    .maybeSingle();

  if (!serviceDriverErr && serviceDriver?.id === DRIVER_ID && serviceDriver?.full_name) {
    ok("service-role drivers lookup works");
  } else {
    fail("service-role drivers lookup", serviceDriverErr?.message ?? "no row");
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
