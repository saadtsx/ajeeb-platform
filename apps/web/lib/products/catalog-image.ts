import sharp from "sharp";

const IMAGE_EXT = /\.(png|jpe?g|webp|heic|gif|avif)$/i;

export function isCatalogImageFile(file: File): boolean {
  return (
    file.type.startsWith("image/") ||
    IMAGE_EXT.test(file.name)
  );
}

function fileBaseName(name: string): string {
  return name.toLowerCase().replace(/\.[^.]+$/, "");
}

function photoLookupName(value: string): string {
  const trimmed = value.trim();
  try {
    const path = new URL(trimmed).pathname;
    return decodeURIComponent(path.split("/").filter(Boolean).pop() ?? trimmed);
  } catch {
    return decodeURIComponent(
      trimmed.split(/[\\/]/).filter(Boolean).pop() ?? trimmed
    );
  }
}

/** Match an uploaded file to an Excel photo cell or SKU. */
export function findCatalogImage(
  files: File[],
  photoFileName: string | null,
  sku: string
): File | undefined {
  const byKey = new Map<string, File>();
  for (const file of files) {
    const lower = file.name.toLowerCase();
    byKey.set(lower, file);
    const base = fileBaseName(file.name);
    if (!byKey.has(base)) byKey.set(base, file);
  }

  if (photoFileName) {
    const key = photoLookupName(photoFileName).toLowerCase();
    const fromExact = byKey.get(key) ?? byKey.get(fileBaseName(key));
    if (fromExact) return fromExact;
  }

  const skuKey = sku.trim().toLowerCase();
  if (!skuKey) return undefined;
  return byKey.get(skuKey) ?? byKey.get(`${skuKey}.webp`);
}

export async function convertCatalogImageToWebp(file: File): Promise<{
  bytes: Buffer;
  fileName: string;
} | null> {
  try {
    const input = Buffer.from(await file.arrayBuffer());
    const bytes = await sharp(input)
      .rotate()
      .resize({ width: 1200, height: 1200, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    const base =
      fileBaseName(file.name).replace(/[^\w.\-]+/g, "_").replace(/^_+|_+$/g, "") ||
      "product";
    return { bytes, fileName: `${base}.webp` };
  } catch {
    return null;
  }
}
