import * as XLSX from "xlsx";

/** Column headers matching the Ajeeb billing master-list spreadsheet. */
export const MASTER_LIST_HEADERS = [
  "رقم الصنف",
  "Product Category (English)",
  "Product Category (Arabic)",
  "Product Name (English)",
  "Product Name (Arabic)",
  "Barcode Number",
  "Product Price",
  "Product Photo",
] as const;

export type MasterListExportRow = {
  sku: string | null;
  categoryEn: string;
  categoryAr: string;
  nameEn: string;
  nameAr: string;
  barcode: string | null;
  priceSar: number | null;
  imageUrl: string | null;
  descriptionEn: string | null;
  descriptionAr: string | null;
};

export function extractBarcode(
  descriptionEn: string | null,
  descriptionAr: string | null,
  explicit?: string | null
): string {
  if (explicit?.trim()) return explicit.trim();
  const sources = [descriptionEn, descriptionAr].filter(Boolean) as string[];
  for (const source of sources) {
    const match = source.match(/Barcode:\s*([^\s|]+)/i);
    if (match?.[1]) return match[1].trim();
  }
  return "";
}

export function photoFileName(imageUrl: string | null): string {
  if (!imageUrl?.trim()) return "";
  const raw = imageUrl.trim();
  try {
    const path = new URL(raw).pathname;
    return decodeURIComponent(path.split("/").filter(Boolean).pop() ?? "");
  } catch {
    return decodeURIComponent(raw.split(/[\\/]/).filter(Boolean).pop() ?? raw);
  }
}

/** Filename like: "ajeeb merchant1 products list.xlsx" */
export function masterListFileName(businessName: string): string {
  const safe = businessName
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const label = safe || "merchant";
  return `ajeeb ${label} products list.xlsx`;
}

export function buildMasterListWorkbook(rows: MasterListExportRow[]): XLSX.WorkBook {
  const sheetRows: (string | number)[][] = [
    [...MASTER_LIST_HEADERS],
    ...rows.map((row) => {
      const sku = row.sku?.trim() ?? "";
      const price =
        row.priceSar != null && Number.isFinite(row.priceSar) ? row.priceSar : "";
      const barcode = extractBarcode(
        row.descriptionEn,
        row.descriptionAr,
        row.barcode
      );
      return [
        sku,
        row.categoryEn || "",
        row.categoryAr || "",
        row.nameEn || "",
        row.nameAr || "",
        barcode,
        price,
        photoFileName(row.imageUrl),
      ];
    }),
  ];

  const sheet = XLSX.utils.aoa_to_sheet(sheetRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "Sheet1");
  return workbook;
}

export function workbookToBuffer(workbook: XLSX.WorkBook): Buffer {
  const bytes = XLSX.write(workbook, {
    type: "buffer",
    bookType: "xlsx",
  }) as Buffer;
  return Buffer.from(bytes);
}
