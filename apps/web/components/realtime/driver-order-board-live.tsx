"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useDriverDeliveriesRealtime } from "@/lib/realtime/hooks";
import { fetchDriverDeliveryListRow } from "@/lib/realtime/client-queries";
import {
  categorizeDriverBoard,
  type DriverBoardItem,
} from "@/lib/drivers/order-board";
import { removeDeliveryFromList } from "@/lib/deliveries/transfer";
import { DriverOrderCard } from "@/components/driver/order-card";
import { Card, CardContent } from "@/components/ui/card";
import { useDriverOfflinePickupGuard } from "@/components/driver/use-driver-offline-pickup-guard";

function mapRow(row: Record<string, unknown>): DriverBoardItem {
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
    deliveryStatus: row.status as DriverBoardItem["deliveryStatus"],
    assignedAt: row.assigned_at as string | null,
    pickedUpAt: row.picked_up_at as string | null,
    deliveredAt: row.delivered_at as string | null,
  };
}

function BoardSection({
  locale,
  title,
  hint,
  items,
  emptyText,
  variant,
  showDeliveredAt = false,
  driverOnline = true,
  onOfflinePickupAttempt,
}: {
  locale: string;
  title: string;
  hint: string;
  items: DriverBoardItem[];
  emptyText: string;
  variant: "pickup" | "on_the_way" | "delivered";
  showDeliveredAt?: boolean;
  driverOnline?: boolean;
  onOfflinePickupAttempt?: () => void;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold text-ink">{title}</h2>
          <p className="text-xs text-ink-muted">{hint}</p>
        </div>
        <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-brand-light px-2.5 text-sm font-bold text-brand">
          {items.length}
        </span>
      </div>

      {items.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="p-6 text-center text-sm text-ink-muted">
            {emptyText}
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <DriverOrderCard
              key={item.orderId}
              locale={locale}
              item={item}
              variant={variant}
              showDeliveredAt={showDeliveredAt}
              driverOnline={driverOnline}
              onOfflinePickupAttempt={onOfflinePickupAttempt}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export function DriverOrderBoardLive({
  locale,
  driverId,
  initialBoard,
  driverOnline = true,
}: {
  locale: string;
  driverId: string;
  initialBoard: {
    toPickup: DriverBoardItem[];
    onTheWay: DriverBoardItem[];
    deliveredToday: DriverBoardItem[];
  };
  driverOnline?: boolean;
}) {
  const ar = locale === "ar";
  const { modal, promptGoOnline } = useDriverOfflinePickupGuard(locale);
  const [items, setItems] = useState<DriverBoardItem[]>(() => [
    ...initialBoard.toPickup,
    ...initialBoard.onTheWay,
    ...initialBoard.deliveredToday,
  ]);

  const upsert = useCallback((mapped: DriverBoardItem) => {
    setItems((prev) => {
      const idx = prev.findIndex((d) => d.orderId === mapped.orderId);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = mapped;
        return next;
      }
      return [mapped, ...prev];
    });
  }, []);

  const removeByOrderId = useCallback((orderId: string) => {
    setItems((prev) => removeDeliveryFromList(prev, orderId));
  }, []);

  const deliveryOrderIdsRef = useRef<Record<string, string>>({});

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
      upsert(mapped);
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
      upsert(mapped);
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

  const board = useMemo(() => categorizeDriverBoard(items), [items]);

  return (
    <div className="space-y-6">
      {modal}
      <BoardSection
        locale={locale}
        title={ar ? "بانتظار الاستلام" : "To pick up"}
        hint={
          ar ? "اذهب إلى المتجر واستلم الطلب" : "Collect these from the store"
        }
        items={board.toPickup}
        emptyText={ar ? "لا يوجد طلبات للاستلام" : "Nothing to pick up"}
        variant="pickup"
        driverOnline={driverOnline}
        onOfflinePickupAttempt={promptGoOnline}
      />

      <BoardSection
        locale={locale}
        title={ar ? "في الطريق" : "On the way"}
        hint={
          ar
            ? "طلبات تحملها للعميل الآن"
            : "Orders you're delivering now"
        }
        items={board.onTheWay}
        emptyText={ar ? "لا يوجد طلبات في الطريق" : "Nothing on the way"}
        variant="on_the_way"
        driverOnline={driverOnline}
        onOfflinePickupAttempt={promptGoOnline}
      />

      <BoardSection
        locale={locale}
        title={ar ? "سُلّمت اليوم" : "Delivered today"}
        hint={ar ? "طلبات أكملتها اليوم" : "Orders you completed today"}
        items={board.deliveredToday}
        emptyText={
          ar ? "لم تُسلّم طلبات اليوم بعد" : "No deliveries completed today yet"
        }
        variant="delivered"
        showDeliveredAt
      />

      <Link href={`/${locale}/driver/history`}>
        <span className="inline-block text-sm font-bold text-brand hover:underline">
          {ar ? "عرض السجل الكامل ←" : "View full history →"}
        </span>
      </Link>
    </div>
  );
}
