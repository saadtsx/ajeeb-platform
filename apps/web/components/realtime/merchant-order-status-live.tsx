"use client";

import { OrderStatusBadge } from "@/components/dashboard/status-badge";
import {
  formatOrderStatus,
  formatOrderStatusDescription,
} from "@/lib/orders/display";
import { useMerchantOrderLive } from "@/lib/realtime/merchant-order-context";

export function MerchantOrderStatusLive({ locale }: { locale: string }) {
  const { status, statusRevision } = useMerchantOrderLive();
  const description = formatOrderStatusDescription(status, locale);

  return (
    <div className="flex flex-col items-end gap-1">
      <OrderStatusBadge
        key={statusRevision}
        status={status}
        label={formatOrderStatus(status, locale)}
        className="animate-live-badge"
      />
      {description && (
        <p className="max-w-[16rem] text-end text-xs font-medium text-ink-muted">
          {description}
        </p>
      )}
    </div>
  );
}
