/**
 * Fill remaining product_master_images slots from licensed public sources.
 *
 * Sources (reuse-friendly licenses only):
 *   1. Open Food Facts (CC-BY-SA product photos)
 *   2. Wikimedia Commons (CC0 / Public Domain / CC-BY, no NC)
 *   3. Optional Pexels if PEXELS_API_KEY is set (Pexels License)
 *
 * Does not scrape retailer sites. Re-hosts to product-images.
 * Dedupes by URL and SHA-256. Max 3 images per product.
 *
 * Usage (from apps/web):
 *   node --env-file=.env.local scripts/backfill-licensed-gallery.mjs --dry-run --limit=8
 *   node --env-file=.env.local scripts/backfill-licensed-gallery.mjs --name="Milk"
 *   node --env-file=.env.local scripts/backfill-licensed-gallery.mjs --limit=80 --offset=0
 */
import { createHash } from "crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "fs";
import { dirname, join, resolve } from "path";
import { fileURLToPath } from "url";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DRY_RUN = process.argv.includes("--dry-run");
const LIMIT = Number(
  (process.argv.find((a) => a.startsWith("--limit=")) ?? "").split("=")[1] || 0
);
const OFFSET = Number(
  (process.argv.find((a) => a.startsWith("--offset=")) ?? "").split("=")[1] || 0
);
const NAME_FILTER = (
  (process.argv.find((a) => a.startsWith("--name=")) ?? "").split("=")[1] || ""
).trim();

const MAX_PRODUCT_GALLERY_IMAGES = 3;
const MIN_BYTES = 4000;
const MIN_DIMENSION = 400;
const USER_AGENT =
  "AjeebGalleryBot/1.0 (ajeeb licensed product gallery; https://ajeeb)";
const CACHE_DIR =
  process.env.AJEEB_IMAGE_CACHE ||
  "c:/Users/Umer Solanki/Downloads/ajeeb-product-images";
const REPORT_PATH =
  process.env.AJEEB_LICENSED_GALLERY_REPORT ||
  "c:/Users/Umer Solanki/Downloads/ajeeb-licensed-gallery-backfill.json";

const STOPWORDS = new Set([
  "fresh",
  "imported",
  "organic",
  "premium",
  "local",
  "pack",
  "pcs",
  "pc",
  "piece",
  "pieces",
  "count",
  "and",
  "the",
  "with",
  "for",
  "from",
  "big",
  "small",
  "medium",
  "large",
  "tray",
  "box",
  "plate",
  "ready",
  "eat",
  "to",
  "of",
  "in",
  "kg",
  "g",
  "gm",
  "ml",
  "l",
  "ltr",
  "one",
  "each",
  "peeled",
  "imported",
  "light",
  "spread",
  "drink",
  "american",
  "small",
  "large",
  "medium",
]);

const GENERIC_FOOD = new Set([
  "apple",
  "banana",
  "orange",
  "grape",
  "milk",
  "bread",
  "rice",
  "water",
  "egg",
  "oil",
  "sugar",
  "salt",
  "tea",
  "coffee",
]);

const SKIP_TITLE_RE =
  /logo|icon|flag|map|coat of arms|diagram|chart|svg|signature|qr code|barcode only|placeholder|flower|blossom|bloom|mold|mould|rotten|spoil|disease|fungus|larva|insect|pest|pathogen|dissection|anatomy|histogram|graph|microscop/i;

const ALLOWED_LICENSE_RE =
  /^(cc0|cc-zero|public domain|pd[- ]|cc[_ -]?by(?![^a-z]*nc)|cc[_ -]?by[_ -]?sa)/i;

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

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalize(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stem(token) {
  if (token.length > 4 && token.endsWith("ies")) return `${token.slice(0, -3)}y`;
  if (token.length > 3 && token.endsWith("es") && !token.endsWith("ses")) {
    return token.slice(0, -2);
  }
  if (token.length > 3 && token.endsWith("s") && !token.endsWith("ss")) {
    return token.slice(0, -1);
  }
  return token;
}

function tokens(value) {
  return normalize(value)
    .split(" ")
    .filter((t) => t && t.length > 1 && !STOPWORDS.has(t) && !/^\d+$/.test(t))
    .map(stem)
    .filter((t) => t && !STOPWORDS.has(t));
}

function searchQuery(name) {
  return String(name || "")
    .replace(/\s*[-–]\s*\d+(?:\.\d+)?\s*(kg|g|gm|ml|l|ltr|pcs|pc).*$/i, "")
    .replace(/\s+\d+(?:\.\d+)?\s*(kg|g|gm|ml|l|ltr|pcs|pc).*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function scoreMatch(productName, candidateName, { minCoverage = 0.4 } = {}) {
  const want = tokens(productName);
  const got = tokens(candidateName);
  if (!want.length || !got.length) return 0;
  const wantSet = new Set(want);
  const gotSet = new Set(got);
  let overlap = 0;
  for (const t of wantSet) if (gotSet.has(t)) overlap += 1;
  if (overlap === 0) return 0;
  const coverage = overlap / wantSet.size;
  const distinctive = [...wantSet].filter((t) => t.length >= 4 && !GENERIC_FOOD.has(t));
  if (distinctive.length && distinctive.every((t) => !gotSet.has(t)) && overlap < 2) {
    return 0;
  }
  if (coverage < minCoverage && overlap < 2) return 0;
  return coverage * 10 + overlap;
}

function normalizeImageUrl(url) {
  try {
    const parsed = new URL(url);
    parsed.hash = "";
    return parsed.toString();
  } catch {
    return String(url || "").split("#")[0];
  }
}

function isPhotoUrl(url) {
  try {
    const path = new URL(url).pathname;
    return /\.(jpe?g|png|webp)$/i.test(path);
  } catch {
    return false;
  }
}

function licenseOk(license) {
  const text = String(license || "").trim();
  if (!text) return false;
  if (/\bnc\b|noncommercial|non-commercial|fair use|all rights reserved/i.test(text)) {
    return false;
  }
  return ALLOWED_LICENSE_RE.test(text.replace(/\s+/g, " "));
}

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function safeSku(sku) {
  return String(sku ?? "product")
    .replace(/[^\w.\-]+/g, "_")
    .slice(0, 40);
}

function uniqueCandidates(items) {
  const seen = new Set();
  const out = [];
  for (const item of items) {
    const url = normalizeImageUrl(item?.url || "");
    if (!url || !isPhotoUrl(url) || seen.has(url)) continue;
    seen.add(url);
    out.push({ ...item, url });
  }
  return out;
}

async function fetchJson(url, headers = {}) {
  let lastError = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json", ...headers },
    });
    if (res.ok) return res.json();
    lastError = new Error(`${url} ${res.status}`);
    if (res.status !== 429 && res.status < 500) break;
    await sleep(1500 * 2 ** attempt);
  }
  throw lastError;
}

function offImageUrls(product) {
  const urls = [];
  const selected = product.selected_images?.front?.display || {};
  for (const value of Object.values(selected)) {
    if (typeof value === "string") urls.push(value);
  }
  for (const key of ["image_front_url", "image_url", "image_front_small_url"]) {
    if (product[key]) urls.push(product[key]);
  }
  return urls;
}

async function collectOpenFoodFacts(productName) {
  const query = searchQuery(productName);
  if (!query) return [];
  const url =
    "https://world.openfoodfacts.org/cgi/search.pl?" +
    new URLSearchParams({
      search_terms: query,
      search_simple: "1",
      action: "process",
      json: "1",
      page_size: "8",
      fields:
        "product_name,brands,image_url,image_front_url,image_front_small_url,selected_images",
    });
  const json = await fetchJson(url);
  const ranked = (json.products || [])
    .map((product) => {
      const name = [product.product_name, product.brands].filter(Boolean).join(" ");
      return {
        name,
        score: scoreMatch(productName, name, { minCoverage: 0.45 }),
        urls: offImageUrls(product),
      };
    })
    .filter((item) => item.score >= 6 && item.urls.length)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  return uniqueCandidates(
    ranked.flatMap((item) =>
      item.urls.map((imageUrl) => ({
        url: imageUrl,
        license: "CC-BY-SA",
        source: "openfoodfacts",
        title: item.name,
      }))
    )
  );
}

function commonsMeta(info, key) {
  return info?.extmetadata?.[key]?.value
    ? String(info.extmetadata[key].value).replace(/<[^>]+>/g, " ").trim()
    : "";
}

function commonsQuery(name) {
  const cleaned = searchQuery(name);
  const core = tokens(cleaned).filter((t) => !GENERIC_FOOD.has(t) || tokens(cleaned).length <= 2);
  const focused = core.slice(-2).join(" ");
  return focused || cleaned;
}

async function collectWikimedia(productName) {
  const query = commonsQuery(productName);
  if (!query) return [];
  const url =
    "https://commons.wikimedia.org/w/api.php?" +
    new URLSearchParams({
      action: "query",
      generator: "search",
      gsrsearch: query,
      gsrnamespace: "6",
      gsrlimit: "12",
      prop: "imageinfo",
      iiprop: "url|size|mime|extmetadata",
      iiurlwidth: "1200",
      format: "json",
      origin: "*",
    });
  const json = await fetchJson(url);
  const pages = Object.values(json.query?.pages || {});
  const candidates = [];
  for (const page of pages) {
    const title = String(page.title || "").replace(/^File:/, "");
    if (SKIP_TITLE_RE.test(title)) continue;
    const info = page.imageinfo?.[0];
    if (!info || !String(info.mime || "").startsWith("image/")) continue;
    if ((info.width || 0) < MIN_DIMENSION || (info.height || 0) < MIN_DIMENSION) {
      continue;
    }
    const license = commonsMeta(info, "LicenseShortName") || commonsMeta(info, "License");
    if (!licenseOk(license)) continue;
    if (scoreMatch(productName, title, { minCoverage: 0.34 }) < 4.5) continue;
    candidates.push({
      url: info.thumburl || info.url,
      license,
      source: "wikimedia",
      title,
    });
  }
  return uniqueCandidates(candidates);
}

async function collectPexels(productName) {
  const key = process.env.PEXELS_API_KEY;
  if (!key) return [];
  const query = searchQuery(productName);
  if (!query) return [];
  const json = await fetchJson(
    "https://api.pexels.com/v1/search?" +
      new URLSearchParams({ query, per_page: "8", orientation: "square" }),
    { Authorization: key }
  );
  return uniqueCandidates(
    (json.photos || [])
      .filter((photo) => scoreMatch(productName, photo.alt || query, { minCoverage: 0.3 }) >= 4)
      .map((photo) => ({
        url: photo.src?.large2x || photo.src?.large || photo.src?.original,
        license: "Pexels License",
        source: "pexels",
        title: photo.alt || query,
      }))
  );
}

async function loadAllRows(admin, table, columns) {
  const rows = [];
  let from = 0;
  while (true) {
    const { data, error } = await admin
      .from(table)
      .select(columns)
      .range(from, from + 999);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
    from += 1000;
  }
  return rows;
}

async function loadGalleryTargets(admin) {
  const products = await loadAllRows(
    admin,
    "product_master",
    "id, sku, name_en, name_ar, image_url, is_active"
  );
  const gallery = await loadAllRows(
    admin,
    "product_master_images",
    "product_master_id, image_url, sort_order"
  );
  const byProduct = new Map();
  for (const row of gallery) {
    const list = byProduct.get(row.product_master_id) || [];
    list.push(row);
    byProduct.set(row.product_master_id, list);
  }
  const needle = NAME_FILTER.toLowerCase();
  return products
    .filter((row) => row.is_active !== false)
    .filter((row) => {
      if (!needle) return true;
      return (
        String(row.name_en || "").toLowerCase().includes(needle) ||
        String(row.name_ar || "").includes(NAME_FILTER)
      );
    })
    .map((row) => {
      const existing = (byProduct.get(row.id) || []).sort(
        (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
      );
      const urls = [
        ...new Set(
          [row.image_url, ...existing.map((item) => item.image_url)]
            .map((url) => normalizeImageUrl(url || ""))
            .filter(Boolean)
        ),
      ];
      return { ...row, existingUrls: urls };
    })
    .filter((row) => row.existingUrls.length < MAX_PRODUCT_GALLERY_IMAGES);
}

async function downloadBuffer(url, destPath) {
  if (destPath && existsSync(destPath) && readFileSync(destPath).length > MIN_BYTES) {
    return readFileSync(destPath);
  }
  const res = await fetch(url, {
    redirect: "follow",
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
    },
  });
  if (!res.ok) throw new Error(`Image download ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < MIN_BYTES) throw new Error(`Image too small (${buf.length})`);
  if (destPath) writeFileSync(destPath, buf);
  return buf;
}

async function hashExistingImages(urls) {
  const hashes = new Set();
  for (const url of urls) {
    try {
      hashes.add(sha256(await downloadBuffer(url)));
    } catch {
      // URL uniqueness still applies
    }
  }
  return hashes;
}

async function prepareImage(buf) {
  const meta = await sharp(buf).metadata();
  if ((meta.width || 0) < MIN_DIMENSION || (meta.height || 0) < MIN_DIMENSION) {
    throw new Error(`Image too small (${meta.width}x${meta.height})`);
  }
  return sharp(buf)
    .rotate()
    .resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
}

async function uploadGalleryImage(admin, sku, bytes, hash) {
  const path = `catalog/${safeSku(sku)}/gallery-${hash.slice(0, 8)}.webp`;
  const { error } = await admin.storage
    .from("product-images")
    .upload(path, bytes, { upsert: true, contentType: "image/webp" });
  if (error) throw error;
  return admin.storage.from("product-images").getPublicUrl(path).data.publicUrl;
}

async function attachGalleryRow(admin, productId, imageUrl, sortOrder) {
  const { error } = await admin.from("product_master_images").upsert(
    {
      product_master_id: productId,
      image_url: imageUrl,
      sort_order: sortOrder,
    },
    { onConflict: "product_master_id,image_url", ignoreDuplicates: true }
  );
  if (error) throw error;
}

async function ingestCandidates(admin, product, attachedUrls, seenHashes, candidates) {
  let added = 0;
  const used = [];
  for (const [slot, candidate] of candidates.entries()) {
    if (attachedUrls.length >= MAX_PRODUCT_GALLERY_IMAGES) break;
    if (attachedUrls.includes(candidate.url)) continue;
    try {
      const dest = join(
        CACHE_DIR,
        `licensed-${safeSku(product.sku)}-${slot}-${sha256(Buffer.from(candidate.url)).slice(0, 8)}.img`
      );
      const raw = await downloadBuffer(candidate.url, dest);
      const hash = sha256(raw);
      if (seenHashes.has(hash)) continue;
      const webp = await prepareImage(raw);
      const webpHash = sha256(webp);
      if (seenHashes.has(webpHash)) continue;
      seenHashes.add(hash);
      seenHashes.add(webpHash);
      if (!DRY_RUN) {
        const publicUrl = await uploadGalleryImage(admin, product.sku, webp, webpHash);
        const hosted = normalizeImageUrl(publicUrl);
        if (attachedUrls.includes(hosted)) continue;
        await attachGalleryRow(admin, product.id, publicUrl, attachedUrls.length);
        attachedUrls.push(hosted);
      } else {
        attachedUrls.push(candidate.url);
      }
      added += 1;
      used.push(candidate);
    } catch {
      // try next licensed candidate
    }
  }
  return { added, used };
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }
  const admin = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  mkdirSync(CACHE_DIR, { recursive: true });

  let products = await loadGalleryTargets(admin);
  if (OFFSET) products = products.slice(OFFSET);
  if (LIMIT > 0) products = products.slice(0, LIMIT);

  console.log(
    `Licensed gallery backfill for ${products.length} products with fewer than ${MAX_PRODUCT_GALLERY_IMAGES} images${DRY_RUN ? " (dry run)" : ""}${NAME_FILTER ? ` name="${NAME_FILTER}"` : ""}.`
  );

  const report = {
    dryRun: DRY_RUN,
    considered: products.length,
    attached: 0,
    filled: 0,
    skipped: [],
    errors: [],
    samples: [],
  };

  for (const [index, product] of products.entries()) {
    const productName = product.name_en || product.name_ar;
    try {
      const attachedUrls = [...product.existingUrls];
      if (product.image_url && !attachedUrls.includes(normalizeImageUrl(product.image_url))) {
        if (!DRY_RUN) {
          await attachGalleryRow(admin, product.id, product.image_url, 0);
        }
        attachedUrls.unshift(normalizeImageUrl(product.image_url));
      }
      if (attachedUrls.length >= MAX_PRODUCT_GALLERY_IMAGES) {
        report.filled += 1;
        continue;
      }

      const seenHashes = await hashExistingImages(attachedUrls);
      const candidates = uniqueCandidates([
        ...(await collectOpenFoodFacts(productName)),
        ...(await collectWikimedia(productName)),
        ...(await collectPexels(productName)),
      ]);
      const ingested = await ingestCandidates(
        admin,
        product,
        attachedUrls,
        seenHashes,
        candidates
      );
      report.attached += ingested.added;
      if (ingested.added > 0) {
        report.filled += 1;
        if (report.samples.length < 20) {
          report.samples.push({
            sku: product.sku,
            name: product.name_en,
            added: ingested.added,
            total: attachedUrls.length,
            sources: ingested.used.map((item) => ({
              source: item.source,
              license: item.license,
              title: item.title,
            })),
          });
        }
      } else {
        report.skipped.push({
          sku: product.sku,
          name: product.name_en,
          reason: "no-licensed-match",
          have: attachedUrls.length,
        });
      }
    } catch (err) {
      report.errors.push({
        sku: product.sku,
        name: product.name_en,
        error: err instanceof Error ? err.message : String(err),
      });
    }

    if ((index + 1) % 10 === 0 || index + 1 === products.length) {
      console.log(
        `Progress ${index + 1}/${products.length} attached=${report.attached} filled=${report.filled} skipped=${report.skipped.length} errors=${report.errors.length}`
      );
    }
    await sleep(400);
  }

  writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
  console.log(
    JSON.stringify(
      {
        dryRun: DRY_RUN,
        considered: report.considered,
        attached: report.attached,
        filled: report.filled,
        skipped: report.skipped.length,
        errors: report.errors.length,
        report: REPORT_PATH,
        samples: report.samples,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
