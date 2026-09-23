export const PRODUCT_UNIT_GROUPS = [
  {
    id: "weight",
    labelEn: "Weight",
    labelAr: "الوزن",
    options: [
      "100 g",
      "250 g",
      "500 g",
      "1 kg",
      "2 kg",
      "5 kg",
      "10 kg",
      "25 kg",
      "50 kg",
    ],
  },
  {
    id: "volume",
    labelEn: "Volume",
    labelAr: "الحجم",
    options: [
      "100 ml",
      "250 ml",
      "500 ml",
      "1 L",
      "1.5 L",
      "2 L",
      "5 L",
      "10 L",
    ],
  },
  {
    id: "count",
    labelEn: "Pieces",
    labelAr: "القطع",
    options: [
      "1 piece",
      "2 pieces",
      "4 pieces",
      "6 pieces",
      "10 pieces",
      "12 pieces",
      "24 pieces",
      "30 pieces",
    ],
  },
  {
    id: "dozen",
    labelEn: "Dozens",
    labelAr: "الدستة",
    options: ["½ dozen", "1 dozen", "2 dozen", "3 dozen", "5 dozen"],
  },
  {
    id: "package",
    labelEn: "Packaging",
    labelAr: "التعبئة",
    options: [
      "1 pack",
      "1 box",
      "1 carton",
      "1 bottle",
      "1 can",
      "1 jar",
      "1 bag",
      "1 sack",
      "1 tray",
      "1 roll",
      "1 pair",
      "1 set",
      "1 bundle",
    ],
  },
] as const;

export const CUSTOM_UNIT_OPTIONS = [
  { value: "g", labelEn: "Gram (g)", labelAr: "غرام" },
  { value: "kg", labelEn: "Kilogram (kg)", labelAr: "كيلوغرام" },
  { value: "ml", labelEn: "Millilitre (ml)", labelAr: "ملليلتر" },
  { value: "L", labelEn: "Litre (L)", labelAr: "لتر" },
  { value: "piece", labelEn: "Piece", labelAr: "قطعة" },
  { value: "dozen", labelEn: "Dozen", labelAr: "دستة" },
  { value: "pack", labelEn: "Pack", labelAr: "عبوة" },
  { value: "box", labelEn: "Box", labelAr: "صندوق" },
  { value: "carton", labelEn: "Carton", labelAr: "كرتون" },
  { value: "bottle", labelEn: "Bottle", labelAr: "زجاجة" },
  { value: "can", labelEn: "Can", labelAr: "علبة" },
  { value: "jar", labelEn: "Jar", labelAr: "مرطبان" },
  { value: "bag", labelEn: "Bag", labelAr: "كيس" },
  { value: "sack", labelEn: "Sack", labelAr: "جوال" },
  { value: "tray", labelEn: "Tray", labelAr: "صينية" },
  { value: "roll", labelEn: "Roll", labelAr: "لفة" },
  { value: "pair", labelEn: "Pair", labelAr: "زوج" },
  { value: "set", labelEn: "Set", labelAr: "طقم" },
  { value: "bundle", labelEn: "Bundle", labelAr: "حزمة" },
] as const;

export const CATALOG_UNIT_OPTIONS = PRODUCT_UNIT_GROUPS.flatMap(
  (group) => group.options
);

export type ParsedCatalogRow = {
  sku: string;
  nameEn: string;
  nameAr: string;
  categoryEn: string;
  categoryAr: string;
  barcode: string | null;
  priceSar: number;
  photoFileName: string | null;
  sourceUrl: string | null;
};

function cellText(value: unknown): string {
  if (value == null) return "";
  return String(value).trim();
}

function normalizeProductTitle(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[\u0640\u064b-\u065f\u0670]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Normalized title for matching product_master rows (category + name). */
export function catalogMasterTitleKey(name: string): string {
  return normalizeProductTitle(name);
}

export function catalogMasterNamesMatch(
  nameEn: string,
  nameAr: string,
  existing: { name_en: string; name_ar: string }
): boolean {
  const wanted = new Set(
    [nameEn, nameAr].map(catalogMasterTitleKey).filter(Boolean)
  );
  if (!wanted.size) return false;
  return [existing.name_en, existing.name_ar]
    .map(catalogMasterTitleKey)
    .some((key) => key && wanted.has(key));
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "general";
}

export function categorySlugFromName(nameEn: string): string {
  return slugify(nameEn || "general");
}

function pickColumn(
  header: string[],
  aliases: string[]
): number {
  const normalized = header.map((h) => h.toLowerCase().trim());
  for (const alias of aliases) {
    const idx = normalized.indexOf(alias.toLowerCase());
    if (idx >= 0) return idx;
  }
  // Partial match fallback
  for (let i = 0; i < normalized.length; i++) {
    for (const alias of aliases) {
      if (normalized[i]?.includes(alias.toLowerCase())) return i;
    }
  }
  return -1;
}

/** Parse SheetJS worksheet rows (array of arrays) into catalog products. */
export function parseCatalogSheetRows(rows: unknown[][]): ParsedCatalogRow[] {
  if (!rows.length) return [];

  const header = (rows[0] ?? []).map((c) => cellText(c));
  const idx = {
    url: pickColumn(header, ["product url", "url"]),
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
    photo: pickColumn(header, ["product photo", "photo", "image", "image file"]),
  };

  if (idx.nameEn < 0 && idx.nameAr < 0) {
    throw new Error("Missing product name columns");
  }
  if (idx.sku < 0) {
    throw new Error("Missing SKU / item number column");
  }

  const out: ParsedCatalogRow[] = [];
  const seenTitles = new Set<string>();

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r] ?? [];
    const sku = cellText(row[idx.sku]);
    const nameEn = cellText(row[idx.nameEn >= 0 ? idx.nameEn : idx.nameAr]);
    const nameAr = cellText(row[idx.nameAr >= 0 ? idx.nameAr : idx.nameEn]);
    if (!sku || (!nameEn && !nameAr)) continue;

    // Keep the first occurrence when the spreadsheet repeats a product title.
    // Case, repeated whitespace, Arabic diacritics and tatweel are ignored.
    const titleKeys = [...new Set([nameEn, nameAr])]
      .map(normalizeProductTitle)
      .filter(Boolean);
    if (titleKeys.some((key) => seenTitles.has(key))) continue;
    titleKeys.forEach((key) => seenTitles.add(key));

    const priceRaw = idx.price >= 0 ? row[idx.price] : 0;
    const priceSar = Number(priceRaw);
    const photoCandidates = [
      idx.photo >= 0 ? cellText(row[idx.photo]) : "",
      ...row.slice(Math.max(header.length - 2, 0)).map(cellText),
    ].filter((v) => /\.(png|jpe?g|webp|heic)$/i.test(v));

    out.push({
      sku,
      nameEn: nameEn || nameAr,
      nameAr: nameAr || nameEn,
      categoryEn: idx.categoryEn >= 0 ? cellText(row[idx.categoryEn]) || "General" : "General",
      categoryAr: idx.categoryAr >= 0 ? cellText(row[idx.categoryAr]) || "عام" : "عام",
      barcode: idx.barcode >= 0 ? cellText(row[idx.barcode]) || null : null,
      priceSar: Number.isFinite(priceSar) && priceSar >= 0 ? priceSar : 0,
      photoFileName: photoCandidates[0] ?? null,
      sourceUrl: idx.url >= 0 ? cellText(row[idx.url]) || null : null,
    });
  }

  return out;
}

export function inferUnitFromName(name: string): string {
  const m = name.match(
    /(\d+(?:\.\d+)?)\s*(kg|kgs|كغم|كيلو|g|gm|غرام|gram|grams|ml|مل|l|ltr|litre|liter|لتر)/i
  );
  if (!m) return "piece";
  const amount = m[1];
  const unit = m[2].toLowerCase();
  if (unit.startsWith("k") || unit.includes("ك") || unit.includes("كيلو")) {
    return `${amount} kg`;
  }
  if (unit === "ml" || unit.includes("مل")) {
    return `${amount} ml`;
  }
  if (unit === "l" || unit.startsWith("ltr") || unit.includes("liter") || unit.includes("لتر")) {
    return `${amount} L`;
  }
  return `${amount} g`;
}

/**
 * Removes trailing pack-size suffixes so variants can be renamed cleanly.
 * e.g. "Beef Tenderloin - 1.5 kg" → "Beef Tenderloin"
 * Also collapses previously concatenated junk: "Test - L - 2 - 5 kg" → "Test"
 */
export function stripPackSizeFromName(name: string): string {
  const trailingPack =
    /\s*[-–—|/]?\s*\(?\s*(?:\d+(?:[.,]\d+)?\s*)?(?:kg|kgs|كغم|كيلو(?:غرام)?|g|gm|غرام|gram|grams|ml|مل(?:ليلتر)?|l|ltr|litre|liter|لتر|piece|pieces|pc|pcs|dozen|doz|دستة|pack|packs|box|carton|bottle|bag|sack)\d*\s*\)?\s*$/i;
  const trailingFragment =
    /\s*[-–—|/]\s*(?:[Ll]\d*|\d+(?:[.,]\d+)?)\s*$/;

  let result = name.trim();
  let previous = "";
  while (result !== previous) {
    previous = result;
    result = result
      .replace(trailingPack, "")
      .replace(trailingFragment, "")
      .replace(/\s{2,}/g, " ")
      .replace(/[\s\-–—|/]+$/g, "")
      .trim();
  }
  return result;
}

/** Build store listing name for a chosen pack size. */
export function buildVariantProductName(baseName: string, unit: string): string {
  const base = stripPackSizeFromName(baseName) || baseName.trim();
  const pack = unit.trim();
  if (!pack) return base;
  // Avoid appending while the merchant is mid-edit (e.g. "5", "5 k").
  if (!isCompletePackUnit(pack)) return base;
  if (base.toLowerCase().endsWith(pack.toLowerCase())) return base;
  return `${base} - ${pack}`;
}

/** Canonical spelling for the unit part of a pack size, keyed by lowercase input. */
const PACK_UNIT_DISPLAY: Record<string, string> = {
  kg: "kg",
  kgs: "kg",
  kilo: "kg",
  kilos: "kg",
  kilogram: "kg",
  kilograms: "kg",
  كغم: "kg",
  كيلو: "kg",
  كيلوغرام: "kg",
  g: "g",
  gm: "g",
  gms: "g",
  gram: "g",
  grams: "g",
  غرام: "g",
  غ: "g",
  ml: "ml",
  milliliter: "ml",
  millilitre: "ml",
  milliliters: "ml",
  millilitres: "ml",
  مل: "ml",
  ملليلتر: "ml",
  l: "L",
  ltr: "L",
  ltrs: "L",
  liter: "L",
  litre: "L",
  liters: "L",
  litres: "L",
  لتر: "L",
};

/** Convert weight labels to grams for equality checks. */
const WEIGHT_TO_GRAMS: Record<string, number> = {
  g: 1,
  gm: 1,
  gms: 1,
  gram: 1,
  grams: 1,
  غرام: 1,
  غ: 1,
  kg: 1000,
  kgs: 1000,
  kilo: 1000,
  kilos: 1000,
  kilogram: 1000,
  kilograms: 1000,
  كغم: 1000,
  كيلو: 1000,
  كيلوغرام: 1000,
};

/** Convert volume labels to millilitres for equality checks. */
const VOLUME_TO_ML: Record<string, number> = {
  ml: 1,
  milliliter: 1,
  millilitre: 1,
  milliliters: 1,
  millilitres: 1,
  مل: 1,
  ملليلتر: 1,
  l: 1000,
  ltr: 1000,
  ltrs: 1000,
  liter: 1000,
  litre: 1000,
  liters: 1000,
  litres: 1000,
  لتر: 1000,
};

/** Folds plurals and abbreviations so pack sizes can be compared. */
const PACK_UNIT_KEY: Record<string, string> = {
  pc: "piece",
  pcs: "piece",
  pieces: "piece",
  doz: "dozen",
  dozens: "dozen",
};

/**
 * Tidies a typed pack size for display: "3kg" → "3 kg", "750GM" → "750 g".
 * Unknown units keep the merchant's own wording.
 */
export function normalizePackUnit(unit: string): string {
  const value = (unit ?? "").normalize("NFKC").trim().replace(/\s+/g, " ");
  if (!value) return "";

  const parts = value.match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/);
  if (!parts) return value;

  const amount = parts[1].replace(",", ".");
  const rest = parts[2].trim();
  if (!rest) return amount;

  const lower = rest.toLowerCase();
  const canonical =
    PACK_UNIT_DISPLAY[lower] ?? (/^[a-z]+$/.test(lower) ? lower : rest);
  return `${amount} ${canonical}`;
}

/**
 * Convert a pack size into a comparable key in base units.
 * Weight → grams, volume → millilitres, so "1.5 kg" and "1500 g" match.
 */
export function packUnitKey(unit: string): string {
  const normalized = normalizePackUnit(unit).toLowerCase();
  const parts = normalized.match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
  if (!parts) return normalized.replace(/\s+/g, "");

  const amount = Number(parts[1]);
  if (!Number.isFinite(amount)) return normalized.replace(/\s+/g, "");

  const rest = parts[2].replace(/\s+/g, "");
  const weight = WEIGHT_TO_GRAMS[rest];
  if (weight != null) {
    return `${roundMeasure(amount * weight)}g`;
  }

  const volume = VOLUME_TO_ML[rest];
  if (volume != null) {
    return `${roundMeasure(amount * volume)}ml`;
  }

  return `${String(amount)}${PACK_UNIT_KEY[rest] ?? rest}`;
}

function roundMeasure(value: number): string {
  // Avoid float noise like 1499.999999 from 1.5 * 1000.
  return String(Math.round(value * 1000) / 1000);
}

/** Comparison key for a product title, ignoring its pack size. */
export function productNameKey(name: string): string {
  return (stripPackSizeFromName(name) || name)
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** True when unit looks finished enough to put in the product title. */
export function isCompletePackUnit(unit: string): boolean {
  const value = unit.trim();
  if (!value) return false;
  return /^(?:\d+(?:[.,]\d+)?\s*)?(?:kg|kgs|g|gm|ml|l|ltr|litre|liter|piece|pieces|pc|pcs|dozen|doz|pack|packs|box|carton|bottle|can|jar|bag|sack|tray|roll|pair|set|bundle|كغم|كيلو|غرام|مل|لتر|دستة)\d*$/i.test(
    value
  );
}
