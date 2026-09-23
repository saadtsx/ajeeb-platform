export const ERROR_MESSAGES = {
  notAuthenticated: {
    en: "Please log in to continue.",
    ar: "يرجى تسجيل الدخول للمتابعة.",
  },
  cartEmpty: {
    en: "Your cart is empty.",
    ar: "السلة فارغة.",
  },
  noAddress: {
    en: "Please add a delivery address first.",
    ar: "يرجى إضافة عنوان توصيل أولاً.",
  },
  invalidAddress: {
    en: "That delivery address is invalid or does not belong to your account.",
    ar: "عنوان التوصيل غير صالح أو لا يخص حسابك.",
  },
  outsideRadius: {
    en: "This store does not deliver to your selected address.",
    ar: "هذا المتجر لا يوصّل إلى العنوان المحدد.",
  },
  merchantUnavailable: {
    en: "This store is not accepting orders right now.",
    ar: "هذا المتجر لا يقبل الطلبات حالياً.",
  },
  merchantClosed: {
    en: "This store is closed right now. Try again during opening hours.",
    ar: "المتجر مغلق حالياً. حاول مرة أخرى خلال أوقات العمل.",
  },
  productUnavailable: {
    en: "One or more products are no longer available.",
    ar: "بعض المنتجات غير متوفرة الآن.",
  },
  minimumOrder: {
    en: "Order total is below the store minimum.",
    ar: "إجمالي الطلب أقل من الحد الأدنى للمتجر.",
  },
  orderFailed: {
    en: "Could not create your order. Please try again.",
    ar: "تعذر إنشاء الطلب. يرجى المحاولة مرة أخرى.",
  },
  idempotencyConflict: {
    en: "An order was already placed for this checkout. Your current basket was not submitted.",
    ar: "تم إنشاء طلب مسبقاً لهذه المحاولة. السلة الحالية لم تُرسل.",
  },
  notAuthorized: {
    en: "You are not allowed to perform this action.",
    ar: "غير مسموح لك بتنفيذ هذا الإجراء.",
  },
  orderNotFound: {
    en: "Order not found.",
    ar: "الطلب غير موجود.",
  },
} as const;

export function errorMessage(
  key: keyof typeof ERROR_MESSAGES,
  locale: string
): string {
  const entry = ERROR_MESSAGES[key];
  return locale === "ar" ? entry.ar : entry.en;
}
