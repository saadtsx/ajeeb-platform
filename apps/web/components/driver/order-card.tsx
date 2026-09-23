import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { formatSar } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { cardVariantForDeliveryStatus } from "@/lib/drivers/order-board";
import {
  DELIVERY_STATUS_LABELS,
  type DeliveryStatus,
} from "@/lib/deliveries/statuses";

export type DriverOrderCardItem = {
  orderId: string;
  orderNumber: string;
  merchantName: string;
  merchantNameAr: string | null;
  deliveryAddress: string;
  totalSar: number;
  deliveryStatus: DeliveryStatus;
  deliveredAt?: string | null;
};

const VARIANT_STYLES = {
  pickup: {
    border: "border-l-amber-500",
    bg: "bg-amber-50/60",
    icon: "📦",
    ctaEn: "Open & pick up",
    ctaAr: "فتح واستلام",
  },
  on_the_way: {
    border: "border-l-sky-500",
    bg: "bg-sky-50/60",
    icon: "🛵",
    ctaEn: "Open delivery",
    ctaAr: "فتح التوصيل",
  },
  delivered: {
    border: "border-l-emerald-500",
    bg: "bg-emerald-50/60",
    icon: "✓",
    ctaEn: "View details",
    ctaAr: "عرض التفاصيل",
  },
} as const;

export function DriverOrderCard({
  locale,
  item,
  variant,
  showDeliveredAt = false,
  driverOnline = true,
  onOfflinePickupAttempt,
}: {
  locale: string;
  item: DriverOrderCardItem;
  variant?: keyof typeof VARIANT_STYLES;
  showDeliveredAt?: boolean;
  driverOnline?: boolean;
  onOfflinePickupAttempt?: () => void;
}) {
  const isAr = locale === "ar";
  const storeName =
    isAr && item.merchantNameAr ? item.merchantNameAr : item.merchantName;
  const statusLabel = DELIVERY_STATUS_LABELS[item.deliveryStatus][
    isAr ? "ar" : "en"
  ];
  const resolvedVariant =
    variant ?? cardVariantForDeliveryStatus(item.deliveryStatus);
  const styles = VARIANT_STYLES[resolvedVariant];
  const isDelivered = resolvedVariant === "delivered";
  const blockWhenOffline = !driverOnline && !isDelivered;

  const card = (
    <article
      className={cn(
        "flex h-full flex-col rounded-2xl border border-line border-l-[6px] bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md",
        styles.border,
        styles.bg
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="text-2xl" aria-hidden>
            {styles.icon}
          </span>
          <div className="min-w-0">
            <p className="truncate text-lg font-extrabold text-ink">
              {item.orderNumber}
            </p>
            <p className="truncate text-sm font-bold text-brand">{storeName}</p>
          </div>
        </div>
        <Badge className="shrink-0">{statusLabel}</Badge>
      </div>

      <p className="mt-3 line-clamp-2 text-sm text-ink-muted">
        📍 {item.deliveryAddress}
      </p>

      <div className="mt-auto flex items-end justify-between gap-2 pt-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">
            {isAr ? "الإجمالي" : "Total"}
          </p>
          <p className="text-lg font-extrabold text-ink">
            {formatSar(item.totalSar, isAr ? "ar-SA" : "en-SA")}
          </p>
          {showDeliveredAt && item.deliveredAt && (
            <p className="mt-1 text-xs text-ink-muted">
              {new Date(item.deliveredAt).toLocaleString(
                isAr ? "ar-SA" : "en-SA"
              )}
            </p>
          )}
        </div>
        {!isDelivered && (
          <span className="rounded-full bg-brand px-3 py-1.5 text-xs font-bold text-white">
            {isAr ? styles.ctaAr : styles.ctaEn}
          </span>
        )}
      </div>
    </article>
  );

  if (blockWhenOffline) {
    return (
      <button
        type="button"
        className="block w-full text-start"
        onClick={onOfflinePickupAttempt}
      >
        {card}
      </button>
    );
  }

  return (
    <Link href={`/${locale}/driver/orders/${item.orderId}`} className="block">
      {card}
    </Link>
  );
}
