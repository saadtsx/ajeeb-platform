/**
 * Match banana.sa catalog images onto product_master rows that have no photo,
 * then insert banana.sa products that are not already in the shared catalog.
 *
 * Usage (from apps/web):
 *   node --env-file=.env.local scripts/backfill-banana-images.mjs --dry-run --limit=8
 *   node --env-file=.env.local scripts/backfill-banana-images.mjs
 *   node --env-file=.env.local scripts/backfill-banana-images.mjs --skip-new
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
const SKIP_NEW = process.argv.includes("--skip-new");
const SKIP_BACKFILL = process.argv.includes("--skip-backfill");
const LIMIT = Number(
  (process.argv.find((a) => a.startsWith("--limit=")) ?? "").split("=")[1] || 0
);
const SITEMAP_PATH =
  process.env.AJEEB_BANANA_SITEMAP ||
  "C:/Users/Umer Solanki/AppData/Local/Temp/banana-sitemap-2.xml";
const CATALOG_CACHE =
  process.env.AJEEB_BANANA_CATALOG ||
  "C:/Users/Umer Solanki/Downloads/ajeeb-banana-catalog.json";
const CACHE_DIR =
  process.env.AJEEB_IMAGE_CACHE ||
  "c:/Users/Umer Solanki/Downloads/ajeeb-product-images";
const REPORT_PATH =
  process.env.AJEEB_BANANA_REPORT ||
  "c:/Users/Umer Solanki/Downloads/ajeeb-banana-image-backfill.json";
const STORE_ID = "542348503";
const DETAILS_URL = "https://api.salla.dev/store/v1/products";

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
  "supplement",
  "collagen",
  "creatine",
]);

const SYNONYMS = {
  apples: "apple",
  bananas: "banana",
  berries: "berry",
  blueberries: "blueberry",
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
  fres: "fresh",
  yoghurt: "yogurt",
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
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeTitle(value) {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[\u0640\u064b-\u065f\u0670]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function slugify(value) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9\u0600-\u06ff]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "general"
  );
}

function stripHtml(html) {
  return String(html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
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
  return raw.map(stem).filter((t) => t && !STOPWORDS.has(t));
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
  const brand = want[0];
  if (brand && brand.length >= 4 && gotSet.has(brand)) score += 3;
  const offHits = [...gotSet].filter((t) => OFF_CATEGORY.has(t));
  const wantOff = [...wantSet].some((t) => OFF_CATEGORY.has(t));
  if (offHits.length && !wantOff) return 0;
  if (coverage < 0.45 && overlap < 2) return 0;
  return score;
}

function inferCategory(name, url) {
  const hay = `${name} ${url}`.toLowerCase();
  if (/supplement|protein-powder|creatine|collagen|pre-workout/.test(hay)) {
    return { en: "Supplements", ar: "مكملات" };
  }
  if (/\/keto|keto/.test(hay)) return { en: "Keto", ar: "كيتو" };
  if (/gluten/.test(hay)) return { en: "Gluten Free", ar: "خالٍ من الجلوتين" };
  if (/vegan/.test(hay)) return { en: "Vegan", ar: "نباتي" };
  if (/drink|tea-coffee|cold-drinks|soda|water-flavor/.test(hay)) {
    return { en: "Beverages", ar: "مشروبات" };
  }
  if (/snack|chip|cookie|biscuit|protein-bar|chocolate|candy/.test(hay)) {
    return { en: "Healthy Snacks", ar: "وجبات خفيفة صحية" };
  }
  if (/organic/.test(hay)) return { en: "Organic", ar: "عضوي" };
  return { en: "Grocery", ar: "بقالة" };
}

function inferUnit(name) {
  const m = String(name).match(
    /(\d+(?:\.\d+)?)\s*(kg|g|gm|ml|l|ltr|liter|litre)/i
  );
  if (!m) return "piece";
  const amount = m[1];
  const unit = m[2].toLowerCase();
  if (unit.startsWith("k")) return `${amount} kg`;
  if (unit === "ml") return `${amount} ml`;
  if (unit.startsWith("l")) return `${amount} L`;
  return `${amount} g`;
}

function parseSitemap(filePath) {
  if (!existsSync(filePath)) {
    throw new Error(`Sitemap not found: ${filePath}`);
  }
  const xml = readFileSync(filePath, "utf8");
  const products = [];
  for (const block of xml.split(/<url>/).slice(1)) {
    const loc = block.match(/<loc>([^<]+)<\/loc>/)?.[1];
    if (!loc || !/\/p\d+/.test(loc) || !loc.includes("/en/")) continue;
    const id = loc.match(/\/p(\d+)/)?.[1];
    const slug = loc.split("/").slice(-2, -1)[0] || "";
    const images = [...block.matchAll(/<image:loc>([^<]+)<\/image:loc>/g)].map(
      (m) => m[1]
    );
    products.push({
      id,
      url: loc,
      slug,
      nameGuess: slug.replace(/-/g, " "),
      image: images[0] || null,
    });
  }
  return products;
}

async function fetchDetails(id, lang) {
  const res = await fetch(`${DETAILS_URL}/${id}/details`, {
    headers: {
      Accept: "application/json",
      "Store-Identifier": STORE_ID,
      "accept-language": lang,
      "S-SOURCE": "twilight",
    },
  });
  if (!res.ok) throw new Error(`details ${id} ${lang} ${res.status}`);
  const json = await res.json();
  const data = json.data || {};
  return {
    id: String(data.id || id),
    name: data.name || "",
    description: stripHtml(data.description).slice(0, 600),
    price:
      typeof data.price === "number"
        ? data.price
        : Number(data.price?.amount ?? 0),
    image: data.image?.url || null,
    gtin: data.gtin || null,
    sku: data.sku || null,
    url: data.url || null,
  };
}

async function loadCatalog(sitemapProducts) {
  if (existsSync(CATALOG_CACHE)) {
    const cached = JSON.parse(readFileSync(CATALOG_CACHE, "utf8"));
    if (Array.isArray(cached.products) && cached.products.length >= 1000) {
      console.log(`Loaded banana catalog cache (${cached.products.length}).`);
      return cached.products;
    }
  }

  if (DRY_RUN) {
    console.log("Dry run: using sitemap titles without fetching every product page.");
    return sitemapProducts.map((item) => ({
      id: item.id,
      url: item.url,
      slug: item.slug,
      nameEn: item.nameGuess,
      nameAr: item.nameGuess,
      descriptionEn: "",
      descriptionAr: "",
      priceSar: 0,
      image: item.image,
    }));
  }

  const catalog = [];
  for (const [index, item] of sitemapProducts.entries()) {
    try {
      const [en, ar] = await Promise.all([
        fetchDetails(item.id, "en"),
        fetchDetails(item.id, "ar"),
      ]);
      catalog.push({
        id: item.id,
        url: item.url,
        slug: item.slug,
        nameEn: en.name || item.nameGuess,
        nameAr: ar.name || en.name || item.nameGuess,
        descriptionEn: en.description || "",
        descriptionAr: ar.description || "",
        priceSar: Number.isFinite(en.price) ? en.price : 0,
        image: en.image || item.image,
        gtin: en.gtin,
        sku: en.sku,
      });
    } catch (err) {
      catalog.push({
        id: item.id,
        url: item.url,
        slug: item.slug,
        nameEn: item.nameGuess,
        nameAr: item.nameGuess,
        descriptionEn: "",
        descriptionAr: "",
        priceSar: 0,
        image: item.image,
        error: err instanceof Error ? err.message : String(err),
      });
    }
    if ((index + 1) % 50 === 0) {
      console.log(`Catalog fetch ${index + 1}/${sitemapProducts.length}`);
      writeFileSync(
        CATALOG_CACHE,
        JSON.stringify({ products: catalog }, null, 2)
      );
    }
    await sleep(80);
  }
  writeFileSync(CATALOG_CACHE, JSON.stringify({ products: catalog }, null, 2));
  return catalog;
}

function pickBestMatch(productName, catalog) {
  const ranked = catalog
    .filter((c) => c.image)
    .map((c) => ({
      ...c,
      score: Math.max(
        scoreMatch(productName, c.nameEn),
        scoreMatch(productName, c.slug.replace(/-/g, " "))
      ),
    }))
    .filter((c) => c.score >= 6)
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

async function loadAllNames(admin) {
  const names = new Set();
  let from = 0;
  while (true) {
    const { data, error } = await admin
      .from("product_master")
      .select("name_en, name_ar")
      .is("owner_merchant_id", null)
      .range(from, from + 999);
    if (error) throw error;
    for (const row of data ?? []) {
      if (row.name_en) names.add(normalizeTitle(row.name_en));
      if (row.name_ar) names.add(normalizeTitle(row.name_ar));
    }
    if (!data || data.length < 1000) break;
    from += 1000;
  }
  return names;
}

async function downloadImage(url, destPath) {
  if (existsSync(destPath) && readFileSync(destPath).length > 200) {
    return destPath;
  }
  const res = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
    },
  });
  if (!res.ok) throw new Error(`Image download ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 200) throw new Error(`Image too small (${buf.length})`);
  writeFileSync(destPath, buf);
  return destPath;
}

async function uploadImage(admin, sku, localPath) {
  const bytes = await sharp(readFileSync(localPath))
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
  return admin.storage.from("product-images").getPublicUrl(path).data.publicUrl;
}

async function ensureCategory(admin, categoryEn, categoryAr) {
  const slug = slugify(categoryEn);
  const { data: existing } = await admin
    .from("categories")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (existing?.id) return existing.id;
  const { data: created, error } = await admin
    .from("categories")
    .insert({
      slug,
      name_en: categoryEn,
      name_ar: categoryAr,
      is_active: true,
      sort_order: 120,
    })
    .select("id")
    .single();
  if (created?.id) return created.id;
  const { data: again } = await admin
    .from("categories")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (again?.id) return again.id;
  throw new Error(error?.message ?? "Could not create category");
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

  const sitemapProducts = parseSitemap(SITEMAP_PATH);
  console.log(`Sitemap EN products: ${sitemapProducts.length}`);
  const catalog = await loadCatalog(sitemapProducts);
  const report = {
    dryRun: DRY_RUN,
    catalog: catalog.length,
    matched: 0,
    updated: 0,
    inserted: 0,
    skipped: [],
    errors: [],
    samples: [],
    newSamples: [],
  };

  if (!SKIP_BACKFILL) {
    let missing = await loadMissingProducts(admin);
    if (LIMIT > 0) missing = missing.slice(0, LIMIT);
    console.log(`Backfilling ${missing.length} products without photos.`);
    for (const [index, product] of missing.entries()) {
      try {
        const best = pickBestMatch(product.name_en || product.name_ar, catalog);
        if (!best) {
          report.skipped.push({ sku: product.sku, name: product.name_en });
        } else {
          report.matched += 1;
          if (report.samples.length < 12) {
            report.samples.push({
              sku: product.sku,
              name: product.name_en,
              matched: best.nameEn,
              score: Number(best.score.toFixed(2)),
            });
          }
          if (!DRY_RUN) {
            const dest = join(CACHE_DIR, `banana-${best.id}.jpg`);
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
      if ((index + 1) % 20 === 0 || index + 1 === missing.length) {
        console.log(
          `Backfill ${index + 1}/${missing.length} matched=${report.matched} updated=${report.updated} skipped=${report.skipped.length}`
        );
      }
    }
  }

  if (!SKIP_NEW) {
    const existingNames = await loadAllNames(admin);
    let newcomers = catalog.filter((item) => {
      const en = normalizeTitle(item.nameEn || "");
      const ar = normalizeTitle(item.nameAr || "");
      return item.image && en && !existingNames.has(en) && !existingNames.has(ar);
    });
    if (LIMIT > 0) newcomers = newcomers.slice(0, LIMIT);
    console.log(`New banana.sa products to insert: ${newcomers.length}`);
    for (const [index, item] of newcomers.entries()) {
      try {
        const category = inferCategory(item.nameEn, item.url);
        if (report.newSamples.length < 12) {
          report.newSamples.push({
            nameEn: item.nameEn,
            category: category.en,
            priceSar: item.priceSar,
          });
        }
        if (!DRY_RUN) {
          const categoryId = await ensureCategory(admin, category.en, category.ar);
          const sku = item.gtin
            ? `BAN-${item.gtin}`.slice(0, 60)
            : `BAN-${item.id}`;
          const dest = join(CACHE_DIR, `banana-${item.id}.jpg`);
          await downloadImage(item.image, dest);
          const imageUrl = await uploadImage(admin, sku, dest);
          const { error } = await admin.from("product_master").insert({
            sku,
            owner_merchant_id: null,
            category_id: categoryId,
            name_en: item.nameEn,
            name_ar: item.nameAr || item.nameEn,
            description_en: item.descriptionEn || null,
            description_ar: item.descriptionAr || null,
            base_unit: inferUnit(item.nameEn),
            list_price_sar: item.priceSar || 0,
            image_url: imageUrl,
            is_active: true,
          });
          if (error) throw error;
          existingNames.add(normalizeTitle(item.nameEn));
          report.inserted += 1;
        }
      } catch (err) {
        report.errors.push({
          name: item.nameEn,
          error: err instanceof Error ? err.message : String(err),
        });
      }
      if ((index + 1) % 20 === 0 || index + 1 === newcomers.length) {
        console.log(
          `Insert ${index + 1}/${newcomers.length} inserted=${report.inserted} errors=${report.errors.length}`
        );
      }
    }
  }

  writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
  console.log(
    JSON.stringify(
      {
        dryRun: DRY_RUN,
        catalog: report.catalog,
        matched: report.matched,
        updated: report.updated,
        inserted: report.inserted,
        skipped: report.skipped.length,
        errors: report.errors.length,
        report: REPORT_PATH,
        samples: report.samples,
        newSamples: report.newSamples,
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
