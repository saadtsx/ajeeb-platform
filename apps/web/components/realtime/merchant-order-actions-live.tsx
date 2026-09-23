"use client";

import { MerchantOrderActions } from "@/components/merchant/order-actions";
import { useMerchantOrderLive } from "@/lib/realtime/merchant-order-context";
import type { OrderStatus } from "@/lib/orders/statuses";
import type { ReadyForPickupBlockReason } from "@/lib/orders/collaboration";

export function MerchantOrderActionsLive({
  locale,
  orderId,
  readyForPickupBlocked = false,
  readyForPickupBlockReason,
}: {
  locale: string;
  orderId: string;
  readyForPickupBlocked?: boolean;
  readyForPickupBlockReason?: ReadyForPickupBlockReason;
}) {
  const { status, setStatus } = useMerchantOrderLive();

  return (
    <MerchantOrderActions
      locale={locale}
      orderId={orderId}
      currentStatus={status}
      readyForPickupBlocked={readyForPickupBlocked}
      readyForPickupBlockReason={readyForPickupBlockReason}
      onStatusUpdated={(next) => setStatus(next as OrderStatus)}
    />
  );
}
