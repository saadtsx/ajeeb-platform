import {
  packUnitKey,
  productNameKey,
  stripPackSizeFromName,
} from "@/lib/products/catalog-import";

type SizeProduct = {
  id: string;
  name_ar: string;
  name_en: string;
  display_name: string;
  unit: string;
  product_master_id: string | null;
  price_sar: number;
  discount_percent: number;
};

function sizeSortValue(unit: string): number {
  const key = packUnitKey(unit);
  const amount = Number(key.replace(/[^\d.]/g, ""));
  return Number.isFinite(amount) ? amount : Number.MAX_SAFE_INTEGER;
}

/** Listings of the same product sold in different packs (1 kg, 2 L, 1 sack, …). */
export function collectProductSizeOptions<T extends SizeProduct>(
  product: T,
  catalog: T[]
): T[] {
  const keyEn = productNameKey(product.name_en);
  const keyAr = productNameKey(product.name_ar);
  const seen = new Map<string, T>();

  for (const row of catalog) {
    const sameMaster =
      Boolean(product.product_master_id) &&
      row.product_master_id === product.product_master_id;
    const sameName =
      (keyEn && productNameKey(row.name_en) === keyEn) ||
      (keyAr && productNameKey(row.name_ar) === keyAr);
    if (!sameName && !sameMaster) continue;

    const unitKey = packUnitKey(row.unit || inferFallbackUnit(row)) || row.id;
    const existing = seen.get(unitKey);
    if (!existing || row.id === product.id) seen.set(unitKey, row);
  }

  if (![...seen.values()].some((row) => row.id === product.id)) {
    seen.set(packUnitKey(product.unit) || product.id, product);
  }

  return [...seen.values()].sort((a, b) => {
    const bySize = sizeSortValue(a.unit) - sizeSortValue(b.unit);
    if (bySize !== 0) return bySize;
    return a.unit.localeCompare(b.unit);
  });
}

function inferFallbackUnit(row: SizeProduct): string {
  return row.unit || row.display_name;
}

export function productTitleWithoutPack(product: SizeProduct): string {
  return (
    stripPackSizeFromName(product.display_name) ||
    stripPackSizeFromName(product.name_en) ||
    product.display_name
  );
}

export function packGroupLabel(unit: string, ar: boolean): string {
  const key = packUnitKey(unit);
  if (key.endsWith("g")) return ar ? "الوزن" : "Weight";
  if (key.endsWith("ml")) return ar ? "الحجم" : "Volume";
  if (/(sack|bag|pack|box|carton|bottle|can|jar)/i.test(unit)) {
    return ar ? "التعبئة" : "Pack";
  }
  return ar ? "الحجم" : "Size";
}

export function salePriceSar(product: Pick<SizeProduct, "price_sar" | "discount_percent">) {
  const discount = Number(product.discount_percent ?? 0);
  return Number(product.price_sar) * (1 - discount / 100);
}
