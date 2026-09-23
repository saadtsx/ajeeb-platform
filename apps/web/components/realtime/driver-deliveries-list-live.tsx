"use client";

import { useCallback, useRef, useState } from "react";
import { useDriverDeliveriesRealtime } from "@/lib/realtime/hooks";
import { fetchDriverDeliveryListRow } from "@/lib/realtime/client-queries";
import type { DriverDeliveryListItem } from "@/lib/realtime/types";
import { cardVariantForDeliveryStatus } from "@/lib/drivers/order-board";
import { DriverOrderCard } from "@/components/driver/order-card";
import type { DeliveryStatus } from "@/lib/deliveries/statuses";
import { removeDeliveryFromList } from "@/lib/deliveries/transfer";
import { useDriverOfflinePickupGuard } from "@/components/driver/use-driver-offline-pickup-guard";

function mapRow(row: Record<string, unknown>): DriverDeliveryListItem {
  const order = row.orders as Record<string, unknown>;
  const merchant = order.merchants as {
    business_name: string;
    business_name_ar: string | null;
  } | null;

  return {
    orderId: order.id as string,
    orderNumber: order.order_number as string,
    merchantName: merchant?.business_name ?? "Store",
    merchantNameAr: merchant?.business_name_ar ?? null,
    deliveryAddress: order.delivery_address_text as string,
    totalSar: Number(order.total_sar),
    orderStatus: order.status as string,
    deliveryStatus: row.status as DeliveryStatus,
  };
}

export function DriverDeliveriesListLive({
  locale,
  driverId,
  initialDeliveries,
  driverOnline = true,
}: {
  locale: string;
  driverId: string;
  initialDeliveries: DriverDeliveryListItem[];
  driverOnline?: boolean;
}) {
  const { modal, promptGoOnline } = useDriverOfflinePickupGuard(locale);
  const [deliveries, setDeliveries] = useState(initialDeliveries);
  const [revisions, setRevisions] = useState<Record<string, number>>({});
  const deliveryOrderIdsRef = useRef<Record<string, string>>({});

  const bump = useCallback((orderId: string) => {
    setRevisions((prev) => ({ ...prev, [orderId]: (prev[orderId] ?? 0) + 1 }));
  }, []);

  const removeByOrderId = useCallback((orderId: string) => {
    setDeliveries((prev) => removeDeliveryFromList(prev, orderId));
  }, []);

  const rememberDelivery = useCallback((deliveryId: string, orderId: string) => {
    deliveryOrderIdsRef.current[deliveryId] = orderId;
  }, []);

  useDriverDeliveriesRealtime(driverId, {
    onInsert: async (row) => {
      const id = row.id as string;
      const full = await fetchDriverDeliveryListRow(id);
      if (!full) return;
      const mapped = mapRow(full as Record<string, unknown>);
      rememberDelivery(id, mapped.orderId);
      setDeliveries((prev) => {
        if (prev.some((d) => d.orderId === mapped.orderId)) return prev;
        return [mapped, ...prev];
      });
      bump(mapped.orderId);
    },
    onUpdate: async (row) => {
      const id = row.id as string;
      const full = await fetchDriverDeliveryListRow(id);
      if (!full) {
        const orderId =
          (row as { order_id?: string }).order_id ??
          deliveryOrderIdsRef.current[id];
        if (orderId) removeByOrderId(orderId);
        return;
      }
      const mapped = mapRow(full as Record<string, unknown>);
      rememberDelivery(id, mapped.orderId);
      setDeliveries((prev) => {
        const next = prev.map((d) =>
          d.orderId === mapped.orderId ? mapped : d
        );
        return next.filter(
          (d) =>
            d.deliveryStatus !== "delivered" &&
            d.deliveryStatus !== "failed_delivery"
        );
      });
      bump(mapped.orderId);
    },
    onDelete: (oldRow) => {
      const deliveryId = oldRow.id as string | undefined;
      const orderId =
        (oldRow.order_id as string | undefined) ??
        (deliveryId ? deliveryOrderIdsRef.current[deliveryId] : undefined);
      if (orderId) removeByOrderId(orderId);
      if (deliveryId) delete deliveryOrderIdsRef.current[deliveryId];
    },
  });

  return (
    <>
      {modal}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {deliveries.map((d) => (
          <div key={`${d.orderId}-${revisions[d.orderId] ?? 0}`}>
            <DriverOrderCard
              locale={locale}
              item={d}
              variant={cardVariantForDeliveryStatus(d.deliveryStatus)}
              driverOnline={driverOnline}
              onOfflinePickupAttempt={promptGoOnline}
            />
          </div>
        ))}
      </div>
    </>
  );
}
