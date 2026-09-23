/**
 * Deletes all demo order data (orders + related rows + proof files).
 * Does NOT touch merchants, products, users, addresses, or categories.
 *
 * Usage: npm run reset:demo-orders
 *        npm run reset:demo-orders -- --dry-run
 *
 * Requires: NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in .env.local
 */
import { createClient } from "@supabase/supabase-js";
import { readFileSync, existsSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const envPath = resolve(__dirname, "../.env.local");
const dryRun = process.argv.includes("--dry-run");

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

async function listProofPaths() {
  const paths = new Set();

  const { data: deliveries } = await supabase
    .from("deliveries")
    .select("id, proof_image_url");
  for (const row of deliveries ?? []) {
    if (row.proof_image_url) paths.add(row.proof_image_url);
  }

  const { data: proofs } = await supabase
    .from("delivery_proofs")
    .select("image_url");
  for (const row of proofs ?? []) {
    if (row.image_url) paths.add(row.image_url);
  }

  const { data: folders } = await supabase.storage
    .from("delivery-proofs")
    .list("", { limit: 500 });
  for (const folder of folders ?? []) {
    if (!folder.name || folder.name === ".emptyFolderPlaceholder") continue;
    const { data: files } = await supabase.storage
      .from("delivery-proofs")
      .list(folder.name, { limit: 500 });
    for (const file of files ?? []) {
      if (file.name) paths.add(`${folder.name}/${file.name}`);
    }
  }

  return [...paths];
}

async function main() {
  console.log("Ajeeb demo order reset");
  if (dryRun) console.log("(dry-run — no data will be deleted)\n");

  const { count: orderCount, error: countErr } = await supabase
    .from("orders")
    .select("*", { count: "exact", head: true });

  if (countErr) {
    console.error("Failed to count orders:", countErr.message);
    process.exit(1);
  }

  const { count: deliveryCount } = await supabase
    .from("deliveries")
    .select("*", { count: "exact", head: true });

  const { count: proofCount } = await supabase
    .from("delivery_proofs")
    .select("*", { count: "exact", head: true });

  const proofPaths = await listProofPaths();

  console.log(`  Orders:           ${orderCount ?? 0}`);
  console.log(`  Deliveries:       ${deliveryCount ?? 0}`);
  console.log(`  Delivery proofs:  ${proofCount ?? 0}`);
  console.log(`  Storage files:    ${proofPaths.length}`);

  if (!orderCount) {
    console.log("\nNothing to reset.");
    return;
  }

  if (dryRun) {
    console.log("\nDry-run complete. Run without --dry-run to delete.");
    return;
  }

  if (proofPaths.length) {
    const { error: storageErr } = await supabase.storage
      .from("delivery-proofs")
      .remove(proofPaths);
    if (storageErr) {
      console.warn("Storage cleanup warning:", storageErr.message);
    } else {
      console.log(`  ✓ Removed ${proofPaths.length} storage file(s)`);
    }
  }

  const { error: deleteErr, count: deleted } = await supabase
    .from("orders")
    .delete({ count: "exact" })
    .gte("created_at", "1970-01-01T00:00:00Z");

  if (deleteErr) {
    console.error("Failed to delete orders:", deleteErr.message);
    process.exit(1);
  }

  console.log(`  ✓ Deleted ${deleted ?? orderCount} order(s) (cascade: items, history, deliveries, proofs)`);

  const { count: remaining } = await supabase
    .from("orders")
    .select("*", { count: "exact", head: true });

  if (remaining) {
    console.error(`  ✗ ${remaining} order(s) still remain`);
    process.exit(1);
  }

  console.log("\nDemo orders reset. Merchants, products, users, and addresses unchanged.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
