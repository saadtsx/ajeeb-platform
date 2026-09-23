/**
 * Attach extra gallery images to existing product_master rows.
 *
 * Sources (authorized / already owned only):
 *   1. product_master.image_url already in the database
 *   2. Extra files already uploaded to the product-images bucket under catalog/{sku}/
 *
 * Does not insert new products, does not scrape retailer websites,
 * and skips duplicate image URLs per product.
 *
 * Usage (from apps/web):
 *   node --env-file=.env.local scripts/sync-product-gallery.mjs
 *   node --env-file=.env.local scripts/sync-product-gallery.mjs --dry-run
 */
import { existsSync, readFileSync } from "fs";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";
import { createClient } from "@supabase/supabase-js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DRY_RUN = process.argv.includes("--dry-run");
const MAX_PRODUCT_GALLERY_IMAGES = 3;

function loadEnvLocal() {
  const envPath = resolve(__dirname, "../.env.local");
  if (!existsSync(envPath)) return;
  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith("'") && val.endsWith("'")) ||
      (val.startsWith('"') && val.endsWith('"'))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val.replace(/\\\$/g, "$");
  }
}

loadEnvLocal();

function safeSku(sku) {
  return String(sku ?? "")
    .replace(/[^\w.\-]+/g, "_")
    .slice(0, 40);
}

async function listSkuObjects(admin, sku) {
  const folder = `catalog/${safeSku(sku)}`;
  const { data, error } = await admin.storage.from("product-images").list(folder, {
    limit: 50,
    sortBy: { column: "name", order: "asc" },
  });
  if (error || !data) return [];
  return data
    .filter((item) => item.name && !item.name.endsWith("/"))
    .map((item) => {
      const path = `${folder}/${item.name}`;
      return admin.storage.from("product-images").getPublicUrl(path).data.publicUrl;
    })
    .filter(Boolean);
}

async function attachImages(admin, productId, urls) {
  const unique = [
    ...new Set(urls.filter((url) => typeof url === "string" && url.trim())),
  ].slice(0, MAX_PRODUCT_GALLERY_IMAGES);
  if (!unique.length) return 0;

  let attached = 0;
  for (const [index, image_url] of unique.entries()) {
    if (DRY_RUN) {
      attached += 1;
      continue;
    }
    const { error } = await admin.from("product_master_images").upsert(
      {
        product_master_id: productId,
        image_url,
        sort_order: index,
      },
      { onConflict: "product_master_id,image_url", ignoreDuplicates: true }
    );
    if (error) {
      console.warn(`[gallery] skip ${productId}:`, error.message);
      continue;
    }
    attached += 1;
  }
  return attached;
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY");
  }

  const admin = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: products, error } = await admin
    .from("product_master")
    .select("id, sku, image_url")
    .eq("is_active", true);

  if (error) throw new Error(error.message);

  let productsTouched = 0;
  let imagesAttached = 0;

  for (const row of products ?? []) {
    const urls = [];
    if (row.image_url) urls.push(row.image_url);
    if (row.sku) {
      const extras = await listSkuObjects(admin, row.sku);
      urls.push(...extras);
    }
    const count = await attachImages(admin, row.id, urls);
    if (count > 0) {
      productsTouched += 1;
      imagesAttached += count;
    }
  }

  console.log(
    `${DRY_RUN ? "[dry-run] " : ""}gallery sync: ${productsTouched} products, ${imagesAttached} image rows (no new products inserted)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
