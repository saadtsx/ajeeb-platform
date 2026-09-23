"use client";

import Link from "next/link";
import { useState } from "react";
import { useMerchantOrdersLiveHandlers } from "@/lib/realtime/merchant-orders-context";
import { fetchMerchantOrderListRow } from "@/lib/realtime/client-queries";
import {
  isNewMerchantOrderStatus,
  type MerchantRecentOrder,
} from "@/lib/realtime/types";
import { DashboardSection } from "@/components/dashboard/dashboard-section";
import { MetricCard } from "@/components/dashboard/metric-card";
import { OrderStatusBadge } from "@/components/dashboard/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatOrderStatus } from "@/lib/orders/display";
import { formatSar } from "@/lib/utils";

function mapRecent(row: Record<string, unknown>): MerchantRecentOrder {
  const customer = row.users as { full_name?: string } | null;
  return {
    id: row.id as string,
    orderNumber: row.order_number as string,
    status: row.status as string,
    totalSar: Number(row.total_sar),
    createdAt: row.created_at as string,
    customerName: customer?.full_name ?? "Customer",
  };
}

export function MerchantNewOrdersMetricLive({
  locale,
  initialNewOrders,
}: {
  locale: string;
  initialNewOrders: number;
}) {
  const ar = locale === "ar";
  const [newOrders, setNewOrders] = useState(initialNewOrders);
  const [revision, setRevision] = useState(0);

  useMerchantOrdersLiveHandlers({
    onInsert: (row) => {
      if (isNewMerchantOrderStatus(row.status as string)) {
        setNewOrders((n) => n + 1);
        setRevision((r) => r + 1);
      }
    },
    onUpdate: (_row, old) => {
      const prev = old?.status as string | undefined;
      const next = _row.status as string;
      if (prev && isNewMerchantOrderStatus(prev) && !isNewMerchantOrderStatus(next)) {
        setNewOrders((n) => Math.max(0, n - 1));
        setRevision((r) => r + 1);
      }
    },
  });

  return (
    <MetricCard
      label={ar ? "طلبات جديدة" : "New orders"}
      value={
        <span key={revision} className="inline-block animate-live-badge">
          {newOrders}
        </span>
      }
      accent
    />
  );
}

export function MerchantRecentOrdersLive({
  locale,
  initialRecentOrders,
}: {
  locale: string;
  initialRecentOrders: MerchantRecentOrder[];
}) {
  const ar = locale === "ar";
  const [recentOrders, setRecentOrders] = useState(initialRecentOrders);

  useMerchantOrdersLiveHandlers({
    onInsert: async (row) => {
      const id = row.id as string;
      if (recentOrders.some((o) => o.id === id)) return;
      const full = await fetchMerchantOrderListRow(id);
      if (!full) return;
      setRecentOrders((prev) =>
        [mapRecent(full as Record<string, unknown>), ...prev].slice(0, 8)
      );
    },
    onUpdate: (row) => {
      const id = row.id as string;
      const status = row.status as string;
      setRecentOrders((prev) =>
        prev.map((o) => (o.id === id ? { ...o, status } : o))
      );
    },
  });

  return (
    <DashboardSection title={ar ? "أحدث الطلبات" : "Recent orders"}>
      {!recentOrders.length ? (
        <Card>
          <CardContent className="p-6 text-sm text-ink-muted">
            {ar ? "لا توجد طلبات بعد" : "No orders yet"}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {recentOrders.map((order) => (
            <Link key={order.id} href={`/${locale}/merchant/orders/${order.id}`}>
              <Card className="transition-shadow hover:shadow-md">
                <CardContent className="flex items-center justify-between gap-3 p-4">
                  <div>
                    <p className="font-semibold">{order.orderNumber}</p>
                    <p className="text-sm text-ink-muted">{order.customerName}</p>
                  </div>
                  <div className="text-end">
                    <OrderStatusBadge
                      status={order.status}
                      label={formatOrderStatus(order.status, locale)}
                    />
                    <p className="mt-1 text-sm font-bold">
                      {formatSar(order.totalSar, ar ? "ar-SA" : "en-SA")}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </DashboardSection>
  );
}
