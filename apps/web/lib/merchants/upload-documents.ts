import {
  MERCHANT_OWNER_ID_TYPES,
  SHOP_REGISTRATION_TYPES,
  type MerchantOwnerIdType,
  type ShopRegistrationType,
} from "./document-types";

const ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/png",
  "application/pdf",
]);

const ALLOWED_IMAGE_MIME = new Set(["image/jpeg", "image/png"]);

export function fileExtension(file: File): string {
  const fromName = file.name.split(".").pop()?.toLowerCase();
  if (fromName && /^[a-z0-9]{2,5}$/.test(fromName)) return fromName;
  if (file.type === "application/pdf") return "pdf";
  if (file.type === "image/png") return "png";
  return "jpg";
}

export function validateMerchantDocument(
  file: File | null,
  locale: string,
  labelEn: string,
  labelAr: string
): { error?: string; file?: File } {
  if (!file || file.size === 0) {
    return {
      error:
        locale === "ar"
          ? `يرجى رفع ${labelAr}.`
          : `Please upload ${labelEn}.`,
    };
  }
  if (!ALLOWED_MIME.has(file.type)) {
    return {
      error:
        locale === "ar"
          ? `${labelAr}: استخدم JPEG أو PNG أو PDF.`
          : `${labelEn}: use JPEG, PNG, or PDF.`,
    };
  }
  return { file };
}

export function validateMerchantImage(
  file: File | null,
  locale: string,
  labelEn: string,
  labelAr: string
): { error?: string; file?: File } {
  if (!file || file.size === 0) {
    return {
      error:
        locale === "ar"
          ? `يرجى رفع ${labelAr}.`
          : `Please upload ${labelEn}.`,
    };
  }
  if (!ALLOWED_IMAGE_MIME.has(file.type)) {
    return {
      error:
        locale === "ar"
          ? `${labelAr}: استخدم JPEG أو PNG.`
          : `${labelEn}: use JPEG or PNG.`,
    };
  }
  return { file };
}

export function parseOwnerIdType(
  value: FormDataEntryValue | null
): MerchantOwnerIdType | null {
  const v = typeof value === "string" ? value : "";
  return MERCHANT_OWNER_ID_TYPES.includes(v as MerchantOwnerIdType)
    ? (v as MerchantOwnerIdType)
    : null;
}

export function parseShopRegistrationType(
  value: FormDataEntryValue | null
): ShopRegistrationType | null {
  const v = typeof value === "string" ? value : "";
  return SHOP_REGISTRATION_TYPES.includes(v as ShopRegistrationType)
    ? (v as ShopRegistrationType)
    : null;
}
