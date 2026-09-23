/**
 * Import NEW ajeeb products list.xlsx into public.product_master.
 *
 * - Parses both sheets (fruits & vegetables, dairy)
 * - Adds a generated product-description paragraph (EN + AR)
 * - Maps each row to its own last-column / Product Photo filename
 *   so duplicate Product Names never steal another row's image
 * - Uploads matched images to the product-images bucket as WebP
 *
 * Usage (from apps/web):
 *   node --env-file=.env.local scripts/import-product-master.mjs
 *   node --env-file=.env.local scripts/import-product-master.mjs --dry-run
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
import XLSX from "xlsx";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DRY_RUN = process.argv.includes("--dry-run");
const SKIP_IMAGES = process.argv.includes("--skip-images");
const XLSX_PATH =
  process.env.AJEEB_PRODUCTS_XLSX ||
  "c:/Users/Umer Solanki/Downloads/NEW ajeeb products list.xlsx";
const DRIVE_LIST_PATH =
  process.env.AJEEB_DRIVE_LIST ||
  "c:/Users/Umer Solanki/Downloads/ajeeb-drive-file-list.json";
const IMAGE_CACHE_DIR =
  process.env.AJEEB_IMAGE_CACHE ||
  "c:/Users/Umer Solanki/Downloads/ajeeb-product-images";
const REPORT_PATH =
  process.env.AJEEB_IMPORT_REPORT ||
  "c:/Users/Umer Solanki/Downloads/ajeeb-product-master-import-report.json";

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

function cellText(value) {
  if (value == null) return "";
  return String(value).trim();
}

function pickColumn(header, aliases) {
  const normalized = header.map((h) => h.toLowerCase().trim());
  for (const alias of aliases) {
    const idx = normalized.indexOf(alias.toLowerCase());
    if (idx >= 0) return idx;
  }
  for (let i = 0; i < normalized.length; i++) {
    for (const alias of aliases) {
      if (normalized[i]?.includes(alias.toLowerCase())) return i;
    }
  }
  return -1;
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

function inferUnitFromName(name) {
  const m = name.match(
    /(\d+(?:\.\d+)?)\s*(kg|kgs|كغم|كيلو|g|gm|غرام|gram|grams|ml|مل|l|ltr|litre|liter|لتر)/i
  );
  if (!m) return "piece";
  const amount = m[1];
  const unit = m[2].toLowerCase();
  if (unit.startsWith("k") || unit.includes("ك") || unit.includes("كيلو")) {
    return `${amount} kg`;
  }
  if (unit === "ml" || unit.includes("مل")) return `${amount} ml`;
  if (
    unit === "l" ||
    unit.startsWith("ltr") ||
    unit.includes("liter") ||
    unit.includes("لتر")
  ) {
    return `${amount} L`;
  }
  return `${amount} g`;
}

function photoFileNameFromRow(row, photoIdx) {
  const fromPhoto = photoIdx >= 0 ? cellText(row[photoIdx]) : "";
  const fromLast = [...row]
    .reverse()
    .map(cellText)
    .find((v) => /\.(png|jpe?g|webp|heic)$/i.test(v));
  // Last column is the HYPERLINK display name for that exact row.
  return fromLast || fromPhoto || null;
}

function parseWorkbook(filePath) {
  const wb = XLSX.read(readFileSync(filePath), { type: "buffer" });
  const products = [];

  for (const sheetName of wb.SheetNames) {
    const raw = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], {
      header: 1,
      defval: null,
      raw: true,
    });
    if (!raw.length) continue;
    const header = (raw[0] ?? []).map((c) => cellText(c));
    const idx = {
      sku: pickColumn(header, ["رقم الصنف", "sku", "item number", "item no"]),
      categoryEn: pickColumn(header, [
        "product category (english)",
        "category (english)",
        "category en",
        "category",
      ]),
      categoryAr: pickColumn(header, [
        "product category (arabic)",
        "category (arabic)",
        "category ar",
      ]),
      nameEn: pickColumn(header, [
        "product name (english)",
        "name (english)",
        "name en",
        "product name",
      ]),
      nameAr: pickColumn(header, [
        "product name (arabic)",
        "name (arabic)",
        "name ar",
      ]),
      barcode: pickColumn(header, ["barcode number", "barcode"]),
      price: pickColumn(header, ["product price", "price", "price sar"]),
      photo: pickColumn(header, [
        "product photo",
        "photo",
        "image",
        "image file",
      ]),
    };

    for (let r = 1; r < raw.length; r++) {
      const row = raw[r] ?? [];
      const nameEn = cellText(row[idx.nameEn >= 0 ? idx.nameEn : idx.nameAr]);
      const nameAr = cellText(row[idx.nameAr >= 0 ? idx.nameAr : idx.nameEn]);
      const sku = idx.sku >= 0 ? cellText(row[idx.sku]) : "";
      if (!nameEn && !nameAr) continue;
      const priceRaw = idx.price >= 0 ? row[idx.price] : 0;
      const priceSar = Number(priceRaw);
      products.push({
        sheet: sheetName,
        row: r + 1,
        sku,
        nameEn: nameEn || nameAr,
        nameAr: nameAr || nameEn,
        categoryEn:
          idx.categoryEn >= 0
            ? cellText(row[idx.categoryEn]) || "General"
            : "General",
        categoryAr:
          idx.categoryAr >= 0
            ? cellText(row[idx.categoryAr]) || "عام"
            : "عام",
        barcode: idx.barcode >= 0 ? cellText(row[idx.barcode]) || null : null,
        priceSar: Number.isFinite(priceSar) && priceSar >= 0 ? priceSar : 0,
        photoFileName: photoFileNameFromRow(row, idx.photo),
      });
    }
  }

  return products;
}

/**
 * Keep one catalog row per category + product name.
 * When names collide, prefer the row that has a SKU, then a barcode,
 * and always keep that row's own photo — never another duplicate's image.
 * If two rows share a name but have different photos and different barcodes,
 * keep both (they are different products with a duplicated title).
 */
function dedupeByName(products) {
  const groups = new Map();
  for (const product of products) {
    const key = `${normalizeTitle(product.categoryEn)}::${normalizeTitle(product.nameEn || product.nameAr)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(product);
  }

  const kept = [];
  const dropped = [];
  for (const [, rows] of groups) {
    if (rows.length === 1) {
      kept.push({ ...rows[0], duplicateGroupSize: 1 });
      continue;
    }

    const photos = new Set(rows.map((r) => (r.photoFileName || "").toLowerCase()));
    const barcodes = new Set(rows.map((r) => r.barcode || "").filter(Boolean));
    const distinctProducts = photos.size > 1 && barcodes.size > 1;

    if (distinctProducts) {
      for (const [index, row] of rows.entries()) {
        const suffix = row.barcode || row.sku || String(index + 1);
        kept.push({
          ...row,
          nameEn: `${row.nameEn} (${suffix})`,
          duplicateGroupSize: rows.length,
          distinctBecause: "same-name-different-photo-and-barcode",
        });
      }
      continue;
    }

    const ranked = [...rows].sort((a, b) => {
      const score = (p) =>
        (p.sku ? 4 : 0) + (p.barcode ? 2 : 0) + (p.photoFileName ? 1 : 0);
      return score(b) - score(a);
    });
    const winner = ranked[0];
    kept.push({ ...winner, duplicateGroupSize: rows.length });
    for (const extra of ranked.slice(1)) {
      dropped.push({
        nameEn: extra.nameEn,
        sku: extra.sku,
        photoFileName: extra.photoFileName,
        keptPhotoFileName: winner.photoFileName,
        keptSku: winner.sku,
      });
    }
  }
  return { kept, dropped };
}

function describeProduct(product) {
  const name = product.nameEn.replace(/\s+/g, " ").trim();
  const nameAr = product.nameAr.replace(/\s+/g, " ").trim();
  const category = product.categoryEn.toLowerCase();
  const unit = inferUnitFromName(name);
  const sizeBit =
    unit && unit !== "piece" ? ` Pack size: ${unit}.` : "";
  const sizeBitAr =
    unit && unit !== "piece" ? ` حجم العبوة: ${unit}.` : "";

  let en;
  let ar;
  if (category.includes("fruit") || category.includes("vegetable")) {
    en = `${name} is a fresh item from the fruits and vegetables aisle, chosen for everyday cooking and snacking.${sizeBit} Keep refrigerated when needed and rinse before use.`;
    ar = `${nameAr} منتج طازج من قسم الفاكهة والخضار، مناسب للطبخ اليومي والوجبات الخفيفة.${sizeBitAr} يُحفظ مبرداً عند الحاجة ويُغسل قبل الاستخدام.`;
  } else if (category.includes("dairy") || category.includes("البان") || category.includes("ألبان")) {
    en = `${name} is a dairy product for daily meals, breakfast, or cooking.${sizeBit} Keep chilled and check the pack date before serving.`;
    ar = `${nameAr} منتج ألبان للاستخدام اليومي في الإفطار أو الطبخ.${sizeBitAr} يُحفظ مبرداً ويُراجع تاريخ الصلاحية قبل التقديم.`;
  } else {
    en = `${name} is a grocery item in the ${product.categoryEn.toLowerCase()} category, stocked for everyday household use.${sizeBit}`;
    ar = `${nameAr} منتج بقالة من فئة ${product.categoryAr} للاستخدام اليومي.${sizeBitAr}`;
  }
  return { descriptionEn: en, descriptionAr: ar, unit };
}

function makeSku(product) {
  if (product.sku && /^\d+$/.test(product.sku)) return product.sku;
  if (product.sku) return product.sku.slice(0, 60);
  const unit = inferUnitFromName(product.nameEn || product.nameAr);
  const unitPart =
    unit && unit !== "piece"
      ? `-${unit.replace(/\s+/g, "").toLowerCase()}`
      : "";
  const nameHash = createHash("sha1")
    .update(
      `${product.categoryEn}|${product.nameEn}|${product.photoFileName || ""}`
    )
    .digest("hex")
    .slice(0, 8);
  if (product.barcode) {
    return `AJB-${product.barcode}${unitPart}-${nameHash}`.slice(0, 60);
  }
  return `AJB-${slugify(product.categoryEn).slice(0, 12)}-${nameHash}`;
}

function formatError(err) {
  if (!err) return "unknown error";
  if (err instanceof Error && err.message && err.message !== "[object Object]") {
    return err.message;
  }
  if (typeof err === "string") return err;
  if (err.message && typeof err.message === "string") return err.message;
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

function loadDriveIndex(listPath) {
  if (!existsSync(listPath)) return new Map();
  const data = JSON.parse(readFileSync(listPath, "utf8"));
  const files = data.all || data.files || [];
  const index = new Map();
  for (const file of files) {
    const name = file.name || (file.path ? file.path.split(/[\\/]/).pop() : "");
    if (!name || !file.id) continue;
    index.set(name.toLowerCase(), { id: file.id, name });
  }
  return index;
}

async function downloadDriveFile(fileId, destPath) {
  if (existsSync(destPath) && readFileSync(destPath).length > 100) {
    return destPath;
  }
  const url = `https://drive.google.com/uc?export=download&id=${fileId}`;
  const res = await fetch(url, { redirect: "follow" });
  if (!res.ok) {
    throw new Error(`Drive download ${fileId} failed: ${res.status}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 80) {
    throw new Error(`Drive download ${fileId} too small (${buf.length} bytes)`);
  }
  writeFileSync(destPath, buf);
  return destPath;
}

async function ensureCategory(admin, categoryEn, categoryAr) {
  const slug = slugify(categoryEn);
  const { data: existing } = await admin
    .from("categories")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (existing?.id) {
    await admin
      .from("categories")
      .update({
        name_en: categoryEn || slug,
        name_ar: categoryAr || categoryEn || slug,
        is_active: true,
      })
      .eq("id", existing.id);
    return existing.id;
  }
  const { data: created, error } = await admin
    .from("categories")
    .insert({
      slug,
      name_en: categoryEn || slug,
      name_ar: categoryAr || categoryEn || slug,
      is_active: true,
      sort_order: 100,
    })
    .select("id")
    .single();
  if (error || !created) {
    const { data: again } = await admin
      .from("categories")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();
    if (again?.id) return again.id;
    throw new Error(error?.message ?? "Could not create category");
  }
  return created.id;
}

const masterByCategory = new Map();

async function loadCategoryMasters(admin, categoryId) {
  if (masterByCategory.has(categoryId)) return masterByCategory.get(categoryId);
  const rows = [];
  let from = 0;
  const page = 1000;
  while (true) {
    const { data, error } = await admin
      .from("product_master")
      .select("id, image_url, sku, name_en, name_ar")
      .eq("category_id", categoryId)
      .is("owner_merchant_id", null)
      .range(from, from + page - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < page) break;
    from += page;
  }
  masterByCategory.set(categoryId, rows);
  return rows;
}

async function findExistingMaster(admin, categoryId, nameEn, nameAr) {
  const data = await loadCategoryMasters(admin, categoryId);
  if (!data.length) return null;
  const wanted = new Set(
    [nameEn, nameAr].map(normalizeTitle).filter(Boolean)
  );
  return (
    data.find((row) =>
      [row.name_en, row.name_ar]
        .map(normalizeTitle)
        .some((key) => key && wanted.has(key))
    ) || null
  );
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
  if (error) throw new Error(error.message);
  const { data } = admin.storage.from("product-images").getPublicUrl(path);
  return data.publicUrl;
}

async function main() {
  if (!existsSync(XLSX_PATH)) {
    throw new Error(`Spreadsheet not found: ${XLSX_PATH}`);
  }

  const parsed = parseWorkbook(XLSX_PATH);
  const { kept, dropped } = dedupeByName(parsed);
  const driveIndex = loadDriveIndex(DRIVE_LIST_PATH);
  mkdirSync(IMAGE_CACHE_DIR, { recursive: true });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!DRY_RUN && (!url || !key)) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }
  const admin = DRY_RUN ? null : createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const report = {
    parsed: parsed.length,
    kept: kept.length,
    droppedDuplicates: dropped,
    inserted: 0,
    updated: 0,
    imagesUploaded: 0,
    imagesMissing: [],
    imageDownloadFailed: [],
    errors: [],
  };

  console.log(
    `Parsed ${parsed.length} rows, keeping ${kept.length} unique products (${dropped.length} name duplicates folded).`
  );

  for (const [index, product] of kept.entries()) {
    const sku = makeSku(product);
    const { descriptionEn, descriptionAr, unit } = describeProduct(product);
    let imageUrl = null;
    const photoKey = product.photoFileName?.toLowerCase() || "";
    const driveFile = photoKey ? driveIndex.get(photoKey) : null;

    if (SKIP_IMAGES) {
      // Retry inserts without re-downloading Drive photos.
    } else if (driveFile) {
      const dest = join(IMAGE_CACHE_DIR, driveFile.name);
      try {
        if (DRY_RUN) {
          report.imagesUploaded += 1;
        } else {
          await downloadDriveFile(driveFile.id, dest);
          imageUrl = await uploadImage(admin, sku, dest);
          report.imagesUploaded += 1;
        }
      } catch (err) {
        report.imageDownloadFailed.push({
          sku,
          nameEn: product.nameEn,
          photoFileName: product.photoFileName,
          error: formatError(err),
        });
      }
    } else if (product.photoFileName) {
      report.imagesMissing.push({
        sku,
        nameEn: product.nameEn,
        photoFileName: product.photoFileName,
        sheet: product.sheet,
        row: product.row,
      });
    }

    if (DRY_RUN) {
      if (index < 3) {
        console.log("SAMPLE", {
          sku,
          nameEn: product.nameEn,
          photoFileName: product.photoFileName,
          driveMatched: Boolean(driveFile),
          descriptionEn,
        });
      }
      continue;
    }

    try {
      const categoryId = await ensureCategory(
        admin,
        product.categoryEn,
        product.categoryAr
      );
      const existing = await findExistingMaster(
        admin,
        categoryId,
        product.nameEn,
        product.nameAr
      );
      const payload = {
        sku: existing?.sku || sku,
        owner_merchant_id: null,
        category_id: categoryId,
        name_en: product.nameEn,
        name_ar: product.nameAr,
        description_en: descriptionEn,
        description_ar: descriptionAr,
        base_unit: unit,
        list_price_sar: product.priceSar,
        image_url: imageUrl ?? existing?.image_url ?? null,
        is_active: true,
      };

      if (existing) {
        const { error } = await admin
          .from("product_master")
          .update(payload)
          .eq("id", existing.id);
        if (error) throw error;
        report.updated += 1;
      } else {
        const { error } = await admin.from("product_master").insert(payload);
        if (error) throw error;
        report.inserted += 1;
      }
    } catch (err) {
      report.errors.push({
        sku,
        nameEn: product.nameEn,
        error: formatError(err),
      });
    }

    if ((index + 1) % 50 === 0) {
      console.log(`Progress ${index + 1}/${kept.length}`);
    }
  }

  writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
  console.log(
    JSON.stringify(
      {
        dryRun: DRY_RUN,
        parsed: report.parsed,
        kept: report.kept,
        inserted: report.inserted,
        updated: report.updated,
        imagesUploaded: report.imagesUploaded,
        imagesMissing: report.imagesMissing.length,
        imageDownloadFailed: report.imageDownloadFailed.length,
        errors: report.errors.length,
        report: REPORT_PATH,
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
