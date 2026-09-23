/**
 * Sets is_available = true for every driver linked to the Al Olaya Baqala
 * merchant, so their online/offline status is governed purely by their shift
 * timings (Saudi time). Drivers can still toggle themselves offline for breaks.
 *
 * Usage: node scripts/set-drivers-online.mjs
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

const { data: owned, error: ownedError } = await supabase
  .from("drivers")
  .select("id")
  .eq("merchant_id", MERCHANT_ID);

if (ownedError) throw new Error(ownedError.message);

const driverIds = (owned ?? []).map((d) => d.id).filter(Boolean);
if (driverIds.length === 0) {
  console.log("No drivers linked to the merchant.");
  process.exit(0);
}

const { data: updated, error: updateError } = await supabase
  .from("drivers")
  .update({ is_available: true })
  .in("id", driverIds)
  .select("full_name");

if (updateError) throw new Error(updateError.message);

for (const d of updated ?? []) {
  console.log(`Availability ON: ${d.full_name}`);
}
console.log(
  `Done. ${updated?.length ?? 0} driver(s) now follow their shift timings.`
);
