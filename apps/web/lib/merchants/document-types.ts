/** Owner ID options on merchant onboarding (citizen vs resident). */
export const MERCHANT_OWNER_ID_TYPES = ["civil_id", "iqama"] as const;

export type MerchantOwnerIdType = (typeof MERCHANT_OWNER_ID_TYPES)[number];

/** Legacy / admin display — includes older values. */
export const OWNER_ID_TYPES = [
  "civil_id",
  "passport",
  "iqama",
  "other",
] as const;

export type OwnerIdType = (typeof OWNER_ID_TYPES)[number];

export const SHOP_REGISTRATION_TYPES = ["commercial_registration"] as const;

export type ShopRegistrationType = (typeof SHOP_REGISTRATION_TYPES)[number];

export function ownerIdTypeLabel(type: string, locale: string): string {
  const ar = locale === "ar";
  const labels: Record<string, [string, string]> = {
    civil_id: ["Saudi National ID", "الهوية الوطنية"],
    passport: ["Passport", "جواز السفر"],
    iqama: ["Iqama / Resident ID", "الإقامة / هوية مقيم"],
    other: ["Other accepted ID", "هوية أخرى مقبولة"],
  };
  const pair = labels[type];
  if (pair) return ar ? pair[1] : pair[0];
  return type;
}

export function merchantOwnerIdOptionLabel(
  type: MerchantOwnerIdType,
  locale: string
): string {
  if (type === "civil_id") {
    return locale === "ar"
      ? "مواطن سعودي — الهوية الوطنية"
      : "Saudi citizen — Saudi National ID / الهوية الوطنية";
  }
  return locale === "ar"
    ? "مقيم — الإقامة / هوية مقيم"
    : "Expatriate/resident — Iqama / Resident ID / الإقامة / هوية مقيم";
}

export function shopRegistrationTypeLabel(type: string, locale: string): string {
  const ar = locale === "ar";
  if (type === "commercial_registration") {
    return ar
      ? "شهادة السجل التجاري"
      : "Shop Commercial Registration / شهادة السجل التجاري";
  }
  if (type === "unified_national_number") {
    return ar
      ? "الرقم الوطني الموحد (UNN)"
      : "Unified National Number (UNN) / الرقم الوطني الموحد";
  }
  return type;
}

export const MERCHANT_DOCUMENT_LABELS = {
  ownerId: {
    en: "Owner ID",
    ar: "هوية المالك",
  },
  addressProof: {
    en: "2. Proof of address (SPL National Address / العنوان الوطني)",
    ar: "2. إثبات العنوان (العنوان الوطني — سبل)",
  },
  commercialRegistration: {
    en: "3. Shop Commercial Registration / شهادة السجل التجاري",
    ar: "3. شهادة السجل التجاري",
  },
  municipalLicense: {
    en: "4. Shop Municipal (Balady) License / رخصة بلدية",
    ar: "4. رخصة بلدية",
  },
  shopOutsidePhoto: {
    en: "Shop outside photo / صورة خارجية للمتجر",
    ar: "صورة خارجية للمتجر",
  },
  brandLogo: {
    en: "Brand logo / profile picture / شعار العلامة / صورة الملف التجاري",
    ar: "شعار العلامة / صورة الملف التجاري",
  },
} as const;

export function merchantDocumentLabel(
  key: keyof typeof MERCHANT_DOCUMENT_LABELS,
  locale: string
): string {
  const entry = MERCHANT_DOCUMENT_LABELS[key];
  if (locale === "ar") {
    return entry.ar;
  }
  return entry.en;
}
