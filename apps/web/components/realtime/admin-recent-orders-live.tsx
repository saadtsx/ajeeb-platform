"use client";

import Link from "next/link";
import { useState } from "react";
import { useAdminOrdersRealtime } from "@/lib/realtime/hooks";
import { fetchAdminOrderRow } from "@/lib/realtime/client-queries";
import { DashboardSection } from "@/components/dashboard/dashboard-section";
import { OrderStatusBadge } from "@/components/dashboard/status-badge";
import { Card, CardContent } from "@/components/ui/card";
import { formatOrderStatus } from "@/lib/orders/display";
import { formatSar } from "@/lib/utils";

type RecentOrder = {
  id: string;
  orderNumber: string;
  status: string;
  totalSar: number;
  merchantName: string;
  customerName: string;
};

function mapRow(row: Record<string, unknown>): RecentOrder {
  const merchant = row.merchants as { business_name?: string } | null;
  const customer = row.users as { full_name?: string } | null;
  return {
    id: row.id as string,
    orderNumber: row.order_number as string,
    status: row.status as string,
    totalSar: Number(row.total_sar),
    merchantName: merchant?.business_name ?? "—",
    customerName: customer?.full_name ?? "—",
  };
}

export function AdminRecentOrdersLive({
  locale,
  initialOrders,
}: {
  locale: string;
  initialOrders: RecentOrder[];
}) {
  const ar = locale === "ar";
  const [orders, setOrders] = useState(initialOrders);

  useAdminOrdersRealtime({
    onInsert: async (row) => {
      const id = row.id as string;
      const full = await fetchAdminOrderRow(id);
      if (!full) return;
      setOrders((prev) => [mapRow(full as Record<string, unknown>), ...prev].slice(0, 8));
    },
    onUpdate: async (row) => {
      const id = row.id as string;
      const full = await fetchAdminOrderRow(id);
      if (!full) return;
      const mapped = mapRow(full as Record<string, unknown>);
      setOrders((prev) => prev.map((o) => (o.id === id ? mapped : o)));
    },
  });

  return (
    <DashboardSection
      title={ar ? "أحدث الطلبات" : "Recent orders"}
      action={
        <Link href={`/${locale}/admin/orders`} className="text-sm font-medium text-brand">
          {ar ? "عرض الكل" : "View all"}
        </Link>
      }
    >
      {!orders.length ? (
        <Card>
          <CardContent className="p-6 text-sm text-ink-muted">—</CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {orders.map((order) => (
            <Card key={order.id}>
              <CardContent className="flex items-center justify-between gap-3 p-4">
                <div>
                  <p className="font-semibold">{order.orderNumber}</p>
                  <p className="text-xs text-ink-muted">
                    {order.merchantName} · {order.customerName}
                  </p>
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
          ))}
        </div>
      )}
    </DashboardSection>
  );
}
