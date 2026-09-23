"use client";

import {
  MerchantDriverAssign,
  type MerchantDeliveryInfo,
} from "@/components/merchant/driver-assign";
import { useMerchantOrderLive } from "@/lib/realtime/merchant-order-context";
import type { DriverRow } from "@/server/queries/drivers";

export function MerchantDriverAssignLive({
  locale,
  orderId,
  drivers,
  initialHasDelivery,
  initialDelivery,
}: {
  locale: string;
  orderId: string;
  drivers: DriverRow[];
  initialHasDelivery: boolean;
  initialDelivery?: MerchantDeliveryInfo | null;
}) {
  const { status, delivery: liveDelivery } = useMerchantOrderLive();
  const hasDelivery =
    initialHasDelivery ||
    (liveDelivery != null && liveDelivery.status !== "failed_delivery");

  const delivery: MerchantDeliveryInfo | null = initialDelivery
    ? {
        ...initialDelivery,
        status: liveDelivery?.status ?? initialDelivery.status,
        driverName: liveDelivery?.driverName ?? initialDelivery.driverName,
      }
    : null;

  return (
    <MerchantDriverAssign
      locale={locale}
      orderId={orderId}
      orderStatus={status}
      drivers={drivers}
      hasDelivery={hasDelivery}
      delivery={delivery?.driverId ? delivery : null}
      skipRefresh
    />
  );
}
