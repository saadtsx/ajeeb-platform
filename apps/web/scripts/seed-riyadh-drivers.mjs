/**
 * Seeds extra drivers for the Al Olaya Baqala merchant so the merchant
 * driver-assignment list has multiple drivers to choose from.
 *
 * For each driver it creates:
 *   - a Supabase Auth user + public.users row (role = driver)
 *   - a public.drivers row (status active, is_available = online flag)
 *   - drivers.merchant_id set to the Al Olaya Baqala merchant
 *   - N active deliveries (with backing orders) => "orders in hand"
 *
 * Online drivers (is_available = true) can be assigned; offline cannot.
 *
 * Usage: npm run seed:riyadh-drivers
 * Requires: NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in .env.local
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync, existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const envPath = resolve(__dirname, "../.env.local");

if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local"
  );
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const MERCHANT_ID = "b0000000-0000-4000-8000-000000000001"; // Al Olaya Baqala
const CUSTOMER_ID = "a0000000-0000-4000-8000-000000000001"; // Demo Customer
const ADDRESS_TEXT = "Al Olaya, Riyadh";
const PASSWORD = "Driver@123";

const DRIVERS = [
  {
    userId: "a0000000-0000-4000-8000-000000000010",
    driverId: "f0000000-0000-4000-8000-000000000002",
    email: "abdul@ajeeb.test",
    name: "Abdul",
    phone: "+966500000011",
    online: true,
    ordersInHand: 2,
  },
  {
    userId: "a0000000-0000-4000-8000-000000000011",
    driverId: "f0000000-0000-4000-8000-000000000003",
    email: "saif@ajeeb.test",
    name: "Saif",
    phone: "+966500000012",
    online: true,
    ordersInHand: 0,
  },
  {
    userId: "a0000000-0000-4000-8000-000000000012",
    driverId: "f0000000-0000-4000-8000-000000000004",
    email: "amir@ajeeb.test",
    name: "Amir",
    phone: "+966500000013",
    online: false,
    ordersInHand: 1,
  },
  {
    userId: "a0000000-0000-4000-8000-000000000013",
    driverId: "f0000000-0000-4000-8000-000000000005",
    email: "wasim@ajeeb.test",
    name: "Wasim",
    phone: "+966500000014",
    online: true,
    ordersInHand: 3,
  },
];

function pad2(n) {
  return String(n).padStart(2, "0");
}

async function ensureAuthUser(driver) {
  const { data: existing } = await supabase.auth.admin.getUserById(
    driver.userId
  );

  if (existing?.user) {
    const { error } = await supabase.auth.admin.updateUserById(driver.userId, {
      email: driver.email,
      password: PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: driver.name },
    });
    if (error) throw new Error(`${driver.email}: ${error.message}`);
  } else {
    const { error } = await supabase.auth.admin.createUser({
      id: driver.userId,
      email: driver.email,
      password: PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: driver.name },
    });
    if (error) throw new Error(`${driver.email}: ${error.message}`);
  }

  // The on_auth_user_created trigger inserts a public.users row with the
  // default role ('customer'), and the DB blocks changing role via UPDATE.
  // Delete that auto-created row and insert a fresh one with role = driver.
  await supabase.from("users").delete().eq("id", driver.userId);

  const { error: userError } = await supabase.from("users").insert({
    id: driver.userId,
    email: driver.email,
    full_name: driver.name,
    role: "driver",
    locale: "en",
  });
  if (userError) throw new Error(`${driver.email} users: ${userError.message}`);
}

async function ensureDriverRow(driver) {
  const { error } = await supabase.from("drivers").upsert(
    {
      id: driver.driverId,
      user_id: driver.userId,
      merchant_id: MERCHANT_ID,
      full_name: driver.name,
      phone: driver.phone,
      status: "active",
      is_available: driver.online,
    },
    { onConflict: "id" }
  );
  if (error) throw new Error(`${driver.name} drivers: ${error.message}`);
}

/**
 * Recreate exactly `ordersInHand` active deliveries for a driver using
 * deterministic ids so the script stays idempotent.
 */
async function seedOrdersInHand(driver, driverIndex) {
  const MAX_SLOTS = 5;
  // Deterministic 12-hex-char suffix: <driverIndex:2><8 zeros><slot:2>
  const suffix = (slot) => `${pad2(driverIndex)}00000000${pad2(slot)}`;
  const orderIds = [];
  for (let slot = 0; slot < MAX_SLOTS; slot++) {
    orderIds.push(`d1000000-0000-4000-8000-${suffix(slot)}`);
  }

  // Deleting the orders cascades to their deliveries.
  await supabase.from("orders").delete().in("id", orderIds);

  const needed = orderIds.slice(0, driver.ordersInHand);
  if (needed.length === 0) return;

  const orders = needed.map((id, i) => ({
    id,
    customer_id: CUSTOMER_ID,
    merchant_id: MERCHANT_ID,
    delivery_address_text: ADDRESS_TEXT,
    status: "driver_assigned",
    driver_id: driver.driverId,
    subtotal_sar: 30,
    delivery_fee_sar: 12,
    total_sar: 42,
    customer_note: `Demo in-hand order ${i + 1} for ${driver.name}`,
  }));

  const { error: orderError } = await supabase.from("orders").insert(orders);
  if (orderError)
    throw new Error(`${driver.name} orders: ${orderError.message}`);

  const deliveries = needed.map((orderId, i) => ({
    id: `d2000000-0000-4000-8000-${suffix(i)}`,
    order_id: orderId,
    driver_id: driver.driverId,
    status: "assigned",
    assigned_at: new Date().toISOString(),
  }));

  const { error: deliveryError } = await supabase
    .from("deliveries")
    .insert(deliveries);
  if (deliveryError)
    throw new Error(`${driver.name} deliveries: ${deliveryError.message}`);
}

for (let i = 0; i < DRIVERS.length; i++) {
  const driver = DRIVERS[i];
  await ensureAuthUser(driver);
  await ensureDriverRow(driver);
  await seedOrdersInHand(driver, i + 1);
  console.log(
    `Ready: ${driver.name} (${driver.online ? "online" : "offline"}, ${driver.ordersInHand} in hand)`
  );
}

console.log("Riyadh drivers seeded for Al Olaya Baqala.");
