/**
 * Backfill product_master rows that have no image by matching Carrefour KSA
 * search results (https://www.carrefourksa.com) to the product name.
 *
 * Usage (from apps/web):
 *   node --env-file=.env.local scripts/backfill-carrefour-images.mjs --dry-run --limit=8
 *   node --env-file=.env.local scripts/backfill-carrefour-images.mjs
 */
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
const SEARCH_ORIGIN = "https://www.carrefourksa.com";
const SEARCH_PATH = "/mafsau/en/search";
const CACHE_DIR =
  process.env.AJEEB_IMAGE_CACHE ||
  "c:/Users/Umer Solanki/Downloads/ajeeb-product-images";
const REPORT_PATH =
  process.env.AJEEB_CARREFOUR_REPORT ||
  "c:/Users/Umer Solanki/Downloads/ajeeb-carrefour-image-backfill.json";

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
  "liter",
  "litre",
  "one",
  "each",
]);

const OFF_CATEGORY = new Set([
  "shampoo",
  "conditioner",
  "serum",
  "lotion",
  "soap",
  "detergent",
  "bleach",
  "diaper",
  "perfume",
  "cologne",
  "jam",
  "jelly",
  "pie",
  "filling",
  "oil",
  "pickled",
  "juice",
  "drink",
  "nectar",
  "smoothie",
  "soda",
]);

const SYNONYMS = {
  apples: "apple",
  bananas: "banana",
  berries: "berry",
  blueberries: "blueberry",
  blueberry: "blueberry",
  strawberries: "strawberry",
  grapes: "grape",
  oranges: "orange",
  lemons: "lemon",
  tomatoes: "tomato",
  potatoes: "potato",
  onions: "onion",
  carrots: "carrot",
  mushrooms: "mushroom",
  lebneh: "labneh",
  labnah: "labneh",
  labne: "labneh",
  beet: "beetroot",
  beets: "beetroot",
  beetroot: "beetroot",
  fres: "fresh",
  yoghurt: "yogurt",
  yougurt: "yogurt",
};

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
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractSize(value) {
  const m = normalize(value).match(
    /(\d+(?:\.\d+)?)\s*(kg|g|gm|ml|l|ltr|liter|litre|pcs|pc|count)?/
  );
  if (!m) return null;
  const amount = m[1];
  const unit = (m[2] || "").replace("gm", "g").replace(/ltr|liter|litre/, "l");
  return unit ? `${amount}${unit}` : amount;
}

function stem(token) {
  const mapped = SYNONYMS[token];
  if (mapped) return mapped;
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
  const raw = normalize(value)
    .split(" ")
    .filter((t) => t && t.length > 1 && !STOPWORDS.has(t) && !/^\d+$/.test(t));
  const out = [];
  for (let i = 0; i < raw.length; i++) {
    const a = stem(raw[i]);
    const b = raw[i + 1] ? stem(raw[i + 1]) : "";
    const compound = b ? SYNONYMS[`${raw[i]}${raw[i + 1]}`] || SYNONYMS[`${a}${b}`] : null;
    if (compound) {
      out.push(compound);
      i += 1;
      continue;
    }
    if (b && !STOPWORDS.has(a) && SYNONYMS[`${a}${b}`]) {
      out.push(SYNONYMS[`${a}${b}`]);
      i += 1;
      continue;
    }
    if (a === "blue" && b === "berry") {
      out.push("blueberry");
      i += 1;
      continue;
    }
    if (a === "beet" && b === "root") {
      out.push("beetroot");
      i += 1;
      continue;
    }
    out.push(a);
  }
  return out.filter((t) => t && !STOPWORDS.has(t));
}

function searchQuery(name) {
  return name
    .replace(/\s*[-–]\s*\d+(?:\.\d+)?\s*(kg|g|gm|ml|l|ltr|pcs|pc).*$/i, "")
    .replace(/\s+\d+(?:\.\d+)?\s*(kg|g|gm|ml|l|ltr|pcs|pc).*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

function slugToName(href) {
  try {
    const path = new URL(href, SEARCH_ORIGIN).pathname;
    const parts = path.split("/").filter(Boolean);
    const pIdx = parts.lastIndexOf("p");
    const slug = pIdx >= 2 ? parts[pIdx - 1] : parts[parts.length - 2] || "";
    return slug.replace(/-/g, " ");
  } catch {
    return "";
  }
}

function scoreMatch(productName, candidateName) {
  const want = tokens(productName);
  const got = tokens(candidateName);
  if (!want.length || !got.length) return 0;

  const wantSet = new Set(want);
  const gotSet = new Set(got);
  let overlap = 0;
  for (const t of wantSet) if (gotSet.has(t)) overlap += 1;
  if (overlap === 0) return 0;

  const coverage = overlap / wantSet.size;
  let score = coverage * 10 + overlap;

  const wantSize = extractSize(productName);
  const gotSize = extractSize(candidateName);
  if (wantSize && gotSize && wantSize === gotSize) score += 2;

  const brand = want[0];
  if (brand && brand.length >= 4 && gotSet.has(brand)) score += 3;

  const offHits = [...gotSet].filter((t) => OFF_CATEGORY.has(t));
  const wantOff = [...wantSet].some((t) => OFF_CATEGORY.has(t));
  if (offHits.length && !wantOff) return 0;

  if (coverage < 0.34 && overlap < 2) return 0;
  return score;
}

function parseSearchHtml(html) {
  const byId = new Map();

  const linkRe =
    /href="([^"]+\/p\/(\d+)[^"]*)"[^>]*>([^<]*)</gi;
  for (const match of html.matchAll(linkRe)) {
    const href = match[1].replace(/&amp;/g, "&");
    const id = match[2];
    const text = match[3].replace(/\s+/g, " ").trim();
    const current = byId.get(id) || { id, href, name: "", image: null };
    if (text && text.length > (current.name?.length || 0)) current.name = text;
    if (!current.name) current.name = slugToName(href);
    current.href = href.startsWith("http") ? href : `${SEARCH_ORIGIN}${href}`;
    byId.set(id, current);
  }

  const imgRe =
    /https:\/\/cdn\.mafrservices\.com\/[^"'\\\s>]+?(\d+)_main\.(?:jpe?g|png|webp)[^"'\\\s>]*/gi;
  for (const match of html.matchAll(imgRe)) {
    const id = match[1];
    const image = match[0].replace(/&amp;/g, "&").split("?")[0];
    const current = byId.get(id) || {
      id,
      href: `${SEARCH_ORIGIN}/mafsau/en/p/${id}`,
      name: "",
      image: null,
    };
    current.image = image;
    if (!current.name) current.name = slugToName(current.href);
    byId.set(id, current);
  }

  return [...byId.values()].filter((item) => item.image);
}

async function searchCarrefour(keyword) {
  const url = `${SEARCH_ORIGIN}${SEARCH_PATH}?keyword=${encodeURIComponent(keyword)}`;
  let lastError = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, {
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
    if (res.ok) {
      const html = await res.text();
      return parseSearchHtml(html);
    }
    lastError = new Error(`Carrefour search ${res.status} for "${keyword}"`);
    if (res.status !== 429 && res.status < 500) break;
    await sleep(1500 * 2 ** attempt);
  }
  throw lastError;
}

function pickBestMatch(productName, candidates) {
  const ranked = candidates
    .map((c) => ({
      ...c,
      score: scoreMatch(productName, c.name || slugToName(c.href)),
    }))
    .filter((c) => c.score >= 4.5)
    .sort((a, b) => b.score - a.score);
  return ranked[0] || null;
}

async function loadMissingProducts(admin) {
  const rows = [];
  let from = 0;
  while (true) {
    const { data, error } = await admin
      .from("product_master")
      .select("id, sku, name_en, name_ar, image_url")
      .is("owner_merchant_id", null)
      .or("image_url.is.null,image_url.eq.")
      .range(from, from + 999);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
    from += 1000;
  }
  return rows.filter((row) => !row.image_url);
}

async function downloadImage(url, destPath) {
  if (existsSync(destPath) && readFileSync(destPath).length > 200) {
    return destPath;
  }
  const res = await fetch(url, {
    redirect: "follow",
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      Referer: `${SEARCH_ORIGIN}/`,
    },
  });
  if (!res.ok) throw new Error(`Image download ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 200) throw new Error(`Image too small (${buf.length})`);
  writeFileSync(destPath, buf);
  return destPath;
}

async function uploadImage(admin, sku, localPath) {
  const input = readFileSync(localPath);
  const bytes = await sharp(input)
    .rotate()
    .resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
  const safeSku = String(sku).replace(/[^\w.\-]+/g, "_").slice(0, 40);
  const path = `catalog/${safeSku}/${Date.now()}-${safeSku}.webp`;
  const { error } = await admin.storage
    .from("product-images")
    .upload(path, bytes, { upsert: true, contentType: "image/webp" });
  if (error) throw error;
  const { data } = admin.storage.from("product-images").getPublicUrl(path);
  return data.publicUrl;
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

  let products = await loadMissingProducts(admin);
  if (OFFSET) products = products.slice(OFFSET);
  if (LIMIT > 0) products = products.slice(0, LIMIT);

  const report = {
    dryRun: DRY_RUN,
    considered: products.length,
    matched: 0,
    updated: 0,
    skipped: [],
    errors: [],
    samples: [],
  };

  console.log(
    `Backfilling images for ${products.length} products without photos${DRY_RUN ? " (dry run)" : ""}.`
  );

  for (const [index, product] of products.entries()) {
    const query = searchQuery(product.name_en || product.name_ar);
    try {
      const candidates = await searchCarrefour(query);
      const best = pickBestMatch(product.name_en || product.name_ar, candidates);
      if (!best) {
        report.skipped.push({
          sku: product.sku,
          name: product.name_en,
          query,
          candidates: candidates.slice(0, 3).map((c) => c.name),
        });
      } else {
        report.matched += 1;
        if (report.samples.length < 12) {
          report.samples.push({
            sku: product.sku,
            name: product.name_en,
            matched: best.name,
            score: Number(best.score.toFixed(2)),
            image: best.image,
          });
        }
        if (!DRY_RUN) {
          const dest = join(CACHE_DIR, `carrefour-${best.id}.jpg`);
          await downloadImage(best.image, dest);
          const imageUrl = await uploadImage(admin, product.sku, dest);
          const { error } = await admin
            .from("product_master")
            .update({ image_url: imageUrl })
            .eq("id", product.id)
            .is("image_url", null);
          if (error) throw error;
          report.updated += 1;
        }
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
        `Progress ${index + 1}/${products.length} matched=${report.matched} updated=${report.updated} skipped=${report.skipped.length} errors=${report.errors.length}`
      );
    }
    await sleep(700);
  }

  writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({
    dryRun: DRY_RUN,
    considered: report.considered,
    matched: report.matched,
    updated: report.updated,
    skipped: report.skipped.length,
    errors: report.errors.length,
    report: REPORT_PATH,
    samples: report.samples,
  }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
