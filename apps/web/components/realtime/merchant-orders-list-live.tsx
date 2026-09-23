"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { useMerchantOrdersLiveHandlers } from "@/lib/realtime/merchant-orders-context";
import { fetchMerchantOrderListRow } from "@/lib/realtime/client-queries";
import type { MerchantOrderListItem } from "@/lib/realtime/types";
import { Card, CardContent } from "@/components/ui/card";
import { OrderStatusBadge } from "@/components/dashboard/status-badge";
import { formatSar } from "@/lib/utils";
import { formatOrderStatus, formatOrderStatusDescription } from "@/lib/orders/display";

function mapRow(row: Record<string, unknown>): MerchantOrderListItem {
  const customer = row.users as { full_name?: string; phone?: string } | null;
  return {
    id: row.id as string,
    orderNumber: row.order_number as string,
    status: row.status as string,
    totalSar: Number(row.total_sar),
    deliveryAddress: row.delivery_address_text as string,
    customerName: customer?.full_name ?? "Customer",
    customerPhone: customer?.phone ?? "",
    customerActionRequired: Boolean(row.customer_action_required),
  };
}

export function MerchantOrdersListLive({
  locale,
  initialOrders,
}: {
  locale: string;
  initialOrders: MerchantOrderListItem[];
}) {
  const ar = locale === "ar";
  const [orders, setOrders] = useState(initialOrders);
  const [revisions, setRevisions] = useState<Record<string, number>>({});

  const bump = useCallback((id: string) => {
    setRevisions((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
  }, []);

  useMerchantOrdersLiveHandlers({
    onInsert: async (row) => {
      const id = row.id as string;
      if (orders.some((o) => o.id === id)) return;
      const full = await fetchMerchantOrderListRow(id);
      if (!full) return;
      setOrders((prev) => [mapRow(full as Record<string, unknown>), ...prev]);
      bump(id);
    },
    onUpdate: (row) => {
      const id = row.id as string;
      const status = row.status as string;
      const totalSar = Number(row.total_sar);
      setOrders((prev) =>
        prev.map((o) =>
          o.id === id
            ? {
                ...o,
                status,
                totalSar: Number.isFinite(totalSar) ? totalSar : o.totalSar,
                customerActionRequired: Boolean(row.customer_action_required),
              }
            : o
        )
      );
      bump(id);
    },
  });

  return (
    <>
      {orders.map((order) => {
        const revision = revisions[order.id] ?? 0;
        const statusDescription = formatOrderStatusDescription(
          order.status,
          locale
        );
        return (
          <Link key={order.id} href={`/${locale}/merchant/orders/${order.id}`}>
            <Card className="transition-shadow hover:shadow-md">
              <CardContent className="space-y-1 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold">{order.orderNumber}</p>
                  <OrderStatusBadge
                    key={revision}
                    status={order.status}
                    label={formatOrderStatus(order.status, locale)}
                    className="max-w-[50%] animate-live-badge truncate sm:max-w-none"
                  />
                </div>
                {order.customerActionRequired && (
                  <p className="text-xs font-bold text-violet-700">
                    {ar
                      ? "بانتظار رد العميل"
                      : "Waiting for customer reply"}
                  </p>
                )}
                {statusDescription && (
                  <p className="text-xs font-medium text-ink-muted">
                    {statusDescription}
                  </p>
                )}
                <p className="text-sm">
                  {order.customerName} · {order.customerPhone}
                </p>
                <p className="text-xs text-ink-muted">{order.deliveryAddress}</p>
                <p className="text-sm font-bold">
                  {formatSar(order.totalSar, ar ? "ar-SA" : "en-SA")}
                </p>
              </CardContent>
            </Card>
          </Link>
        );
      })}
    </>
  );
}
