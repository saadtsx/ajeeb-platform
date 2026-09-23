import { Badge } from "@/components/ui/badge";
import { orderStatusBadgeStyle } from "@/lib/orders/display";
import { cn } from "@/lib/utils";

const MERCHANT_STATUS_VARIANT: Record<string, "success" | "warn" | "muted" | "default"> = {
  active: "success",
  pending: "warn",
  suspended: "muted",
  rejected: "muted",
};

const DRIVER_STATUS_VARIANT: Record<string, "success" | "warn" | "muted" | "default"> = {
  active: "success",
  pending: "warn",
  suspended: "muted",
};

export function OrderStatusBadge({
  status,
  label,
  className,
}: {
  status: string;
  label: string;
  className?: string;
}) {
  const style = orderStatusBadgeStyle(status);
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center truncate rounded-pill px-2.5 py-0.5 text-xs font-semibold",
        className
      )}
      style={{ background: style.background, color: style.color }}
    >
      {label}
    </span>
  );
}

export function MerchantStatusBadge({
  status,
  label,
  className,
}: {
  status: string;
  label: string;
  className?: string;
}) {
  return (
    <Badge variant={MERCHANT_STATUS_VARIANT[status] ?? "default"} className={className}>
      {label}
    </Badge>
  );
}

export function DriverStatusBadge({
  status,
  label,
  className,
}: {
  status: string;
  label: string;
  className?: string;
}) {
  return (
    <Badge variant={DRIVER_STATUS_VARIANT[status] ?? "default"} className={className}>
      {label}
    </Badge>
  );
}

export function AvailabilityBadge({
  available,
  locale,
}: {
  available: boolean;
  locale: string;
}) {
  return (
    <Badge variant={available ? "success" : "muted"}>
      {available
        ? locale === "ar"
          ? "متاح"
          : "Available"
        : locale === "ar"
          ? "غير متاح"
          : "Unavailable"}
    </Badge>
  );
}

export function HoursOpenBadge({
  open,
  locale,
}: {
  open: boolean;
  locale: string;
}) {
  return (
    <Badge variant={open ? "success" : "muted"}>
      {open
        ? locale === "ar"
          ? "مفتوح"
          : "Open"
        : locale === "ar"
          ? "مغلق"
          : "Closed"}
    </Badge>
  );
}
