/**
 * Attach up to 3 distinct gallery images per product_master row.
 *
 * Sources (high-confidence name match only):
 *   1. Carrefour KSA product pages (cdn.mafrservices.com)
 *   2. banana.sa sitemap + Salla details images[]
 *
 * Re-hosts files to the product-images bucket. Does not overwrite
 * product_master.image_url. Skips duplicate URLs and identical bytes.
 *
 * Usage (from apps/web):
 *   node --env-file=.env.local scripts/backfill-product-gallery.mjs --dry-run --limit=8
 *   node --env-file=.env.local scripts/backfill-product-gallery.mjs --name="Apple Gala"
 *   node --env-file=.env.local scripts/backfill-product-gallery.mjs --limit=20 --offset=0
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
const MIN_BYTES = 2000;
const MIN_DIMENSION = 200;
const SEARCH_ORIGIN = "https://www.carrefourksa.com";
const SEARCH_PATH = "/mafsau/en/search";
const BANANA_DETAILS_URL = "https://api.salla.dev/store/v1/products";
const BANANA_STORE_ID = "542348503";
const CACHE_DIR =
  process.env.AJEEB_IMAGE_CACHE ||
  "c:/Users/Umer Solanki/Downloads/ajeeb-product-images";
const REPORT_PATH =
  process.env.AJEEB_GALLERY_REPORT ||
  "c:/Users/Umer Solanki/Downloads/ajeeb-product-gallery-backfill.json";
const BANANA_SITEMAP_PATH =
  process.env.AJEEB_BANANA_SITEMAP ||
  "C:/Users/Umer Solanki/AppData/Local/Temp/banana-sitemap-2.xml";
const BANANA_CATALOG_CACHE =
  process.env.AJEEB_BANANA_CATALOG ||
  "C:/Users/Umer Solanki/Downloads/ajeeb-banana-catalog.json";
const BANANA_SITEMAP_URLS = [
  "https://banana.sa/sitemap.xml",
  "https://banana.sa/sitemaps/sitemap.xml",
  "https://banana.sa/en/sitemap.xml",
];

const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
  "Accept-Language": "en-US,en;q=0.9",
};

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
  "land",
  "nature",
  "natureland",
  "banana",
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
  "bar",
  "keto",
  "protein",
  "powder",
  "chips",
  "cookie",
  "biscuit",
  "biscuits",
  "teething",
  "baby",
  "flavour",
  "flavor",
  "supplement",
  "collagen",
  "creatine",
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

const SKIP_PATH_RE =
  /logo|icon|sprite|banner|placeholder|favicon|badge|watermark|pixel|1x1|spacer/i;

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
    const compound = b
      ? SYNONYMS[`${raw[i]}${raw[i + 1]}`] || SYNONYMS[`${a}${b}`]
      : null;
    if (compound) {
      out.push(compound);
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
  return String(name || "")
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

function scoreMatch(productName, candidateName, { minCoverage = 0.34 } = {}) {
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
  if (
    brand &&
    brand.length >= 4 &&
    !GENERIC_FOOD.has(brand) &&
    gotSet.has(brand)
  ) {
    score += 3;
  }

  const distinctive = [...wantSet].filter((t) => t.length >= 4 && !GENERIC_FOOD.has(t));
  if (distinctive.length && distinctive.some((t) => !gotSet.has(t))) return 0;

  const offHits = [...gotSet].filter((t) => OFF_CATEGORY.has(t));
  const wantOff = [...wantSet].some((t) => OFF_CATEGORY.has(t));
  if (offHits.length && !wantOff) return 0;

  if (coverage < minCoverage && overlap < 2) return 0;
  return score;
}

function normalizeImageUrl(url) {
  try {
    const parsed = new URL(url);
    parsed.hash = "";
    parsed.search = "";
    return parsed.toString();
  } catch {
    return String(url || "").split("?")[0].split("#")[0];
  }
}

function isProductPhotoUrl(url) {
  try {
    const path = new URL(url).pathname;
    if (SKIP_PATH_RE.test(path) || /\/_next\/static\//.test(path)) return false;
    return /\.(jpe?g|png|webp)$/i.test(path);
  } catch {
    return false;
  }
}

function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function safeSku(sku) {
  return String(sku ?? "product")
    .replace(/[^\w.\-]+/g, "_")
    .slice(0, 40);
}

function uniqueUrls(urls) {
  const seen = new Set();
  const out = [];
  for (const raw of urls) {
    if (!raw || typeof raw !== "string") continue;
    const url = normalizeImageUrl(raw.trim());
    if (!url || seen.has(url) || !isProductPhotoUrl(url)) continue;
    seen.add(url);
    out.push(url);
  }
  return out;
}

function siblingCarrefourUrls(mainUrl, productId) {
  if (!mainUrl || !productId) return [];
  return ["_main", "_1", "_2", "_3"].map((suffix) =>
    mainUrl.replace(
      new RegExp(`${productId}_(?:main|\\d+)\\.(jpe?g|png|webp)`, "i"),
      `${productId}${suffix}.$1`
    )
  );
}

function parseCarrefourSearchHtml(html) {
  const byId = new Map();
  const linkRe = /href="([^"]+\/p\/(\d+)[^"]*)"[^>]*>([^<]*)</gi;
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
    const image = normalizeImageUrl(match[0].replace(/&amp;/g, "&"));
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

  return [...byId.values()].filter((item) => item.id && (item.image || item.href));
}

function extractCarrefourProductImages(html, productId) {
  const found = [];
  const imgRe =
    /https:\/\/cdn\.mafrservices\.com\/[^"'\\\s>]+?\.(?:jpe?g|png|webp)[^"'\\\s>]*/gi;
  for (const match of html.matchAll(imgRe)) {
    const url = normalizeImageUrl(match[0].replace(/&amp;/g, "&"));
    if (productId && !url.includes(productId)) continue;
    found.push(url);
  }
  return uniqueUrls(found);
}

async function fetchText(url, extraHeaders = {}) {
  let lastError = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, {
      redirect: "follow",
      headers: { ...BROWSER_HEADERS, ...extraHeaders },
    });
    if (res.ok) return res.text();
    lastError = new Error(`${url} ${res.status}`);
    if (res.status !== 429 && res.status < 500) break;
    await sleep(1500 * 2 ** attempt);
  }
  throw lastError;
}

async function searchCarrefour(keyword) {
  const url = `${SEARCH_ORIGIN}${SEARCH_PATH}?keyword=${encodeURIComponent(keyword)}`;
  const html = await fetchText(url);
  return parseCarrefourSearchHtml(html);
}

function pickCarrefourMatches(productName, candidates, limit = 3) {
  return candidates
    .map((c) => ({
      ...c,
      score: scoreMatch(productName, c.name || slugToName(c.href)),
    }))
    .filter((c) => c.score >= 4.5)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

async function collectCarrefourImages(productName) {
  const query = searchQuery(productName);
  if (!query) return { match: null, urls: [] };
  const candidates = await searchCarrefour(query);
  const matches = pickCarrefourMatches(productName, candidates, 3);
  if (!matches.length) return { match: null, urls: [] };

  const best = matches[0];
  const urls = matches.map((item) => item.image).filter(Boolean);
  for (const match of matches) {
    urls.push(...siblingCarrefourUrls(match.image, match.id));
    try {
      const html = await fetchText(match.href);
      urls.push(...extractCarrefourProductImages(html, match.id));
    } catch {
      // Keep any search-result photo we already have.
    }
  }
  return { match: best, urls: uniqueUrls(urls) };
}

function parseBananaSitemapXml(xml) {
  const products = [];
  for (const block of xml.split(/<url>/).slice(1)) {
    const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1];
    if (!loc || !/\/p\d+/.test(loc)) continue;
    const id = loc.match(/\/p(\d+)/)?.[1];
    const slug = loc.split("/").slice(-2, -1)[0] || "";
    const images = [...block.matchAll(/<image:loc>([^<]+)<\/image:loc>/g)].map(
      (m) => m[1]
    );
    products.push({
      id,
      url: loc,
      slug,
      nameEn: slug.replace(/-/g, " "),
      images: uniqueUrls(images),
    });
  }
  return products;
}

async function loadBananaCatalog() {
  if (existsSync(BANANA_CATALOG_CACHE)) {
    try {
      const cached = JSON.parse(readFileSync(BANANA_CATALOG_CACHE, "utf8"));
      const rows = Array.isArray(cached.products) ? cached.products : cached;
      if (Array.isArray(rows) && rows.length >= 50) {
        return rows.map((item) => ({
          id: item.id,
          url: item.url,
          slug: item.slug || "",
          nameEn: item.nameEn || item.nameGuess || item.slug?.replace(/-/g, " ") || "",
          images: uniqueUrls([
            item.image,
            ...(Array.isArray(item.images) ? item.images : []),
          ]),
        }));
      }
    } catch {
      // fall through to sitemap
    }
  }

  if (existsSync(BANANA_SITEMAP_PATH)) {
    return parseBananaSitemapXml(readFileSync(BANANA_SITEMAP_PATH, "utf8"));
  }

  for (const sitemapUrl of BANANA_SITEMAP_URLS) {
    try {
      const xml = await fetchText(sitemapUrl);
      if (!xml.includes("<url>")) continue;
      const parsed = parseBananaSitemapXml(xml);
      if (parsed.length) return parsed;
    } catch {
      // try next sitemap
    }
  }
  return [];
}

function pickBananaMatch(productName, catalog) {
  const ranked = catalog
    .filter((c) => c.images.length || c.nameEn)
    .map((c) => ({
      ...c,
      score: Math.max(
        scoreMatch(productName, c.nameEn, { minCoverage: 0.45 }),
        scoreMatch(productName, (c.slug || "").replace(/-/g, " "), {
          minCoverage: 0.45,
        })
      ),
    }))
    .filter((c) => c.score >= 6)
    .sort((a, b) => b.score - a.score);
  return ranked[0] || null;
}

function collectSallaImageUrls(data) {
  const urls = [];
  if (data?.image?.url) urls.push(data.image.url);
  if (Array.isArray(data?.images)) {
    for (const img of data.images) {
      if (typeof img === "string") urls.push(img);
      else if (img?.url) urls.push(img.url);
    }
  }
  return uniqueUrls(urls);
}

async function fetchBananaDetailsImages(id) {
  const res = await fetch(`${BANANA_DETAILS_URL}/${id}/details`, {
    headers: {
      Accept: "application/json",
      "Store-Identifier": BANANA_STORE_ID,
      "accept-language": "en",
      "S-SOURCE": "twilight",
    },
  });
  if (!res.ok) throw new Error(`banana details ${id} ${res.status}`);
  const json = await res.json();
  return collectSallaImageUrls(json.data || {});
}

async function collectBananaImages(productName, catalog) {
  if (!catalog.length) return { match: null, urls: [] };
  const best = pickBananaMatch(productName, catalog);
  if (!best) return { match: null, urls: [] };
  const urls = [...best.images];
  try {
    urls.push(...(await fetchBananaDetailsImages(best.id)));
  } catch {
    // sitemap images are still usable
  }
  return { match: best, urls: uniqueUrls(urls) };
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

  const nameNeedle = NAME_FILTER.toLowerCase();
  const targets = products
    .filter((row) => row.is_active !== false)
    .filter((row) => {
      if (!nameNeedle) return true;
      return (
        String(row.name_en || "").toLowerCase().includes(nameNeedle) ||
        String(row.name_ar || "").includes(NAME_FILTER)
      );
    })
    .map((row) => {
      const existing = (byProduct.get(row.id) || []).sort(
        (a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)
      );
      const urls = uniqueUrls([
        row.image_url,
        ...existing.map((item) => item.image_url),
      ]);
      return { ...row, existing, existingUrls: urls };
    })
    .filter((row) => row.existingUrls.length < MAX_PRODUCT_GALLERY_IMAGES);

  return targets;
}

async function downloadBuffer(url, destPath) {
  if (destPath && existsSync(destPath) && readFileSync(destPath).length > MIN_BYTES) {
    return readFileSync(destPath);
  }
  const res = await fetch(url, {
    redirect: "follow",
    headers: {
      ...BROWSER_HEADERS,
      Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      Referer: `${SEARCH_ORIGIN}/`,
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
      const buf = await downloadBuffer(url);
      hashes.add(sha256(buf));
    } catch {
      // URL uniqueness still applies
    }
  }
  return hashes;
}

async function prepareImage(buf) {
  const meta = await sharp(buf).metadata();
  const width = meta.width || 0;
  const height = meta.height || 0;
  if (width < MIN_DIMENSION || height < MIN_DIMENSION) {
    throw new Error(`Image too small (${width}x${height})`);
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

async function ensurePrimaryRow(admin, product) {
  if (!product.image_url) return product.existingUrls;
  if (product.existingUrls.includes(normalizeImageUrl(product.image_url))) {
    return product.existingUrls;
  }
  if (DRY_RUN) return uniqueUrls([product.image_url, ...product.existingUrls]);
  await attachGalleryRow(admin, product.id, product.image_url, 0);
  return uniqueUrls([product.image_url, ...product.existingUrls]);
}

async function ingestCandidates(admin, product, attachedUrls, seenHashes, candidates) {
  const fresh = uniqueUrls(candidates).filter(
    (candidate) => !attachedUrls.includes(candidate)
  );
  let added = 0;
  const used = [];
  for (const [slot, candidate] of fresh.entries()) {
    if (attachedUrls.length >= MAX_PRODUCT_GALLERY_IMAGES) break;
    try {
      const dest = join(
        CACHE_DIR,
        `gallery-${safeSku(product.sku)}-${slot}-${sha256(Buffer.from(candidate)).slice(0, 8)}.img`
      );
      const raw = await downloadBuffer(candidate, dest);
      const hash = sha256(raw);
      if (seenHashes.has(hash)) continue;
      const webp = await prepareImage(raw);
      const webpHash = sha256(webp);
      if (seenHashes.has(webpHash)) continue;
      seenHashes.add(hash);
      seenHashes.add(webpHash);

      if (!DRY_RUN) {
        const publicUrl = await uploadGalleryImage(
          admin,
          product.sku,
          webp,
          webpHash
        );
        const hosted = normalizeImageUrl(publicUrl);
        if (attachedUrls.includes(hosted)) continue;
        await attachGalleryRow(admin, product.id, publicUrl, attachedUrls.length);
        attachedUrls.push(hosted);
      } else {
        attachedUrls.push(candidate);
      }
      added += 1;
      used.push(candidate);
    } catch {
      // try the next candidate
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
    `Gallery backfill for ${products.length} products with fewer than ${MAX_PRODUCT_GALLERY_IMAGES} images${DRY_RUN ? " (dry run)" : ""}${NAME_FILTER ? ` name="${NAME_FILTER}"` : ""}.`
  );

  const bananaCatalog = await loadBananaCatalog();
  console.log(`Banana catalog candidates: ${bananaCatalog.length}`);

  const report = {
    dryRun: DRY_RUN,
    considered: products.length,
    bananaCatalog: bananaCatalog.length,
    attached: 0,
    filled: 0,
    skipped: [],
    errors: [],
    samples: [],
  };

  for (const [index, product] of products.entries()) {
    const productName = product.name_en || product.name_ar;
    try {
      const attachedUrls = await ensurePrimaryRow(admin, product);
      const needed = MAX_PRODUCT_GALLERY_IMAGES - attachedUrls.length;
      if (needed <= 0) {
        report.filled += 1;
        continue;
      }

      const seenHashes = await hashExistingImages(attachedUrls);
      const sources = [];
      let added = 0;

      const carrefour = await collectCarrefourImages(productName);
      if (carrefour.match) {
        sources.push({
          source: "carrefour",
          name: carrefour.match.name,
          score: Number(carrefour.match.score.toFixed(2)),
        });
        const ingested = await ingestCandidates(
          admin,
          product,
          attachedUrls,
          seenHashes,
          carrefour.urls
        );
        added += ingested.added;
      }

      if (!carrefour.match && attachedUrls.length < MAX_PRODUCT_GALLERY_IMAGES) {
        const banana = await collectBananaImages(productName, bananaCatalog);
        if (banana.match) {
          sources.push({
            source: "banana",
            name: banana.match.nameEn,
            score: Number(banana.match.score.toFixed(2)),
          });
          const ingested = await ingestCandidates(
            admin,
            product,
            attachedUrls,
            seenHashes,
            banana.urls
          );
          added += ingested.added;
        }
      }

      report.attached += added;
      if (added > 0) {
        report.filled += 1;
        if (report.samples.length < 16) {
          report.samples.push({
            sku: product.sku,
            name: product.name_en,
            added,
            total: attachedUrls.length,
            sources,
          });
        }
      } else if (!sources.length) {
        report.skipped.push({
          sku: product.sku,
          name: product.name_en,
          reason: "no-high-confidence-match",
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
    await sleep(700);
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
