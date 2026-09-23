import { ORDER_STATUS_DESCRIPTIONS, ORDER_STATUS_LABELS } from "@/lib/deliveries/statuses";

export function formatPaymentMethod(method: string, locale: string): string {
  if (method === "cash_or_pos_on_delivery") {
    return locale === "ar"
      ? "نقداً / نقاط البيع عند التسليم"
      : "Cash / POS on delivery";
  }
  if (method === "cash_on_delivery") {
    return locale === "ar" ? "نقداً عند التسليم" : "Cash on delivery";
  }
  if (method === "pos_on_delivery") {
    return locale === "ar" ? "نقاط البيع عند التسليم" : "POS on delivery";
  }
  return method;
}

export function formatOrderStatus(status: string, locale: string): string {
  const entry = ORDER_STATUS_LABELS[status];
  if (!entry) return status;
  return locale === "ar" ? entry.ar : entry.en;
}

export function formatOrderStatusDescription(
  status: string,
  locale: string
): string | null {
  const entry = ORDER_STATUS_DESCRIPTIONS[status];
  if (!entry) return null;
  return locale === "ar" ? entry.ar : entry.en;
}

/** Customer-only labels — does not change merchant/admin copy. */
const CUSTOMER_STATUS_LABELS: Record<string, { en: string; ar: string }> = {
  pending: { en: "Awaiting super market", ar: "بانتظار البقالة" },
};

/** Customer-only descriptions — does not change merchant/admin copy. */
const CUSTOMER_STATUS_DESCRIPTIONS: Record<string, { en: string; ar: string }> = {
  placed: {
    en: "We received your order.",
    ar: "استلمنا طلبك.",
  },
  pending: {
    en: "Waiting for the super market to accept your order.",
    ar: "بانتظار قبول البقالة لطلبك.",
  },
  accepted: {
    en: "The store accepted your order and will start preparing it soon.",
    ar: "قبل المتجر طلبك وسيبدأ التحضير قريباً.",
  },
  preparing: {
    en: "The store is picking items. You'll be notified if anything is unavailable or short on quantity.",
    ar: "المتجر يجهّز المنتجات. سنبلغك إذا كان أي منتج غير متوفر أو بكمية أقل.",
  },
  arrived_at_store: {
    en: "The driver is at the super market.",
    ar: "السائق عند البقالة.",
  },
  picked_up: {
    en: "The driver has your order and is on the way.",
    ar: "استلم السائق الطلب وهو في الطريق.",
  },
  on_the_way: {
    en: "The driver has your order and is on the way.",
    ar: "استلم السائق الطلب وهو في الطريق.",
  },
};

export function formatCustomerOrderStatus(status: string, locale: string): string {
  const custom = CUSTOMER_STATUS_LABELS[status];
  if (custom) return locale === "ar" ? custom.ar : custom.en;
  return formatOrderStatus(status, locale);
}

export function formatCustomerOrderStatusDescription(
  status: string,
  locale: string
): string | null {
  const custom = CUSTOMER_STATUS_DESCRIPTIONS[status];
  if (custom) return locale === "ar" ? custom.ar : custom.en;
  return formatOrderStatusDescription(status, locale);
}

export function customerStoreDisplayName(
  merchants: {
    business_name?: string | null;
    business_name_ar?: string | null;
  } | null,
  locale: string
): string {
  const ar = locale === "ar";
  if (ar && merchants?.business_name_ar) return merchants.business_name_ar;
  if (merchants?.business_name) return merchants.business_name;
  return ar ? "المتجر" : "Store";
}

/** Shared semantic colors for order status chips (merchant/admin inline + customer classes). */
const ORDER_STATUS_BADGE: Record<
  string,
  { bg: string; fg: string; className: string }
> = {
  placed: {
    bg: "#fef9c3",
    fg: "#854d0e",
    className: "bg-yellow-50 text-yellow-800",
  },
  pending: {
    bg: "#fef9c3",
    fg: "#854d0e",
    className: "bg-yellow-50 text-yellow-800",
  },
  accepted: {
    bg: "#dbeafe",
    fg: "#1d4ed8",
    className: "bg-blue-50 text-blue-700",
  },
  preparing: {
    bg: "#ede9fe",
    fg: "#6d28d9",
    className: "bg-violet-50 text-violet-700",
  },
  ready_for_pickup: {
    bg: "#ffedd5",
    fg: "#c2410c",
    className: "bg-orange-50 text-orange-700",
  },
  driver_assigned: {
    bg: "#ccfbf1",
    fg: "#0f766e",
    className: "bg-teal-50 text-teal-700",
  },
  arrived_at_store: {
    bg: "#e0f2fe",
    fg: "#0369a1",
    className: "bg-sky-50 text-sky-700",
  },
  picked_up: {
    bg: "#e0f2fe",
    fg: "#0284c7",
    className: "bg-sky-50 text-sky-700",
  },
  on_the_way: {
    bg: "#e0f2fe",
    fg: "#0284c7",
    className: "bg-sky-50 text-sky-700",
  },
  out_for_delivery: {
    bg: "#e0f2fe",
    fg: "#0284c7",
    className: "bg-sky-50 text-sky-700",
  },
  arrived_at_customer: {
    bg: "#dbeafe",
    fg: "#2563eb",
    className: "bg-blue-50 text-blue-700",
  },
  delivered: {
    bg: "#dff6ea",
    fg: "#1e8054",
    className: "bg-ajeeb-green/15 text-status-ok",
  },
  completed: {
    bg: "#dff6ea",
    fg: "#1e8054",
    className: "bg-ajeeb-green/15 text-status-ok",
  },
  cancelled: {
    bg: "#fde8e8",
    fg: "#c53030",
    className: "bg-red-50 text-status-bad",
  },
  rejected: {
    bg: "#fde8e8",
    fg: "#c53030",
    className: "bg-red-50 text-status-bad",
  },
  delivery_failed: {
    bg: "#fde8e8",
    fg: "#c53030",
    className: "bg-red-50 text-status-bad",
  },
};

const DEFAULT_STATUS_BADGE = {
  bg: "#f3f4f6",
  fg: "#4b5563",
  className: "bg-surface-alt text-ink-muted",
};

function resolveOrderStatusBadge(status: string) {
  return ORDER_STATUS_BADGE[status] ?? DEFAULT_STATUS_BADGE;
}

/** Inherited dashboard chip colors (merchant/admin). Customer UI uses classes. */
export function orderStatusBadgeStyle(status: string): {
  background: string;
  color: string;
} {
  const chip = resolveOrderStatusBadge(status);
  return { background: chip.bg, color: chip.fg };
}

/** Semantic status chip classes using Ajeeb tokens — not a new taxonomy. */
export function orderStatusBadgeClass(status: string): string {
  return resolveOrderStatusBadge(status).className;
}
