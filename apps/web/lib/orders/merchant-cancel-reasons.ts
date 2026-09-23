/** Preset reasons a merchant picks when rejecting or cancelling an order. */
export const MERCHANT_ORDER_CANCEL_REASONS: {
  key: string;
  en: string;
  ar: string;
}[] = [
  {
    key: "out_of_stock",
    en: "Items out of stock",
    ar: "المنتجات غير متوفرة",
  },
  {
    key: "store_too_busy",
    en: "Store too busy",
    ar: "المتجر مشغول جداً",
  },
  {
    key: "outside_delivery_area",
    en: "Outside delivery area",
    ar: "خارج نطاق التوصيل",
  },
  {
    key: "closing_soon",
    en: "Store closing soon",
    ar: "المتجر يغلق قريباً",
  },
  {
    key: "customer_unreachable",
    en: "Could not reach customer",
    ar: "تعذر التواصل مع العميل",
  },
  {
    key: "other",
    en: "Other",
    ar: "أخرى",
  },
];

export const MERCHANT_CANCEL_OTHER_KEY = "other";

export function resolveMerchantCancelReasonNote(
  reasonKey: string,
  customReason: string | undefined,
  locale: string
): string | null {
  const key = reasonKey.trim();
  const preset = MERCHANT_ORDER_CANCEL_REASONS.find((r) => r.key === key);
  if (!preset) return null;

  if (key === MERCHANT_CANCEL_OTHER_KEY) {
    const custom = (customReason ?? "").trim();
    if (custom.length < 3) return null;
    return custom.slice(0, 300);
  }

  return locale === "ar" ? preset.ar : preset.en;
}
