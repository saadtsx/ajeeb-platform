"use client";

import { useCallback, useState } from "react";
import { useAdminOrdersRealtime } from "@/lib/realtime/hooks";
import { fetchAdminOrderRow } from "@/lib/realtime/client-queries";
import type { AdminOrderListItem } from "@/lib/realtime/types";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableHeaderCell,
  DataTableRow,
} from "@/components/dashboard/data-table";
import { OrderStatusBadge } from "@/components/dashboard/status-badge";
import { formatPaymentMethod, formatOrderStatus } from "@/lib/orders/display";
import { formatSar } from "@/lib/utils";

function mapAdminRow(row: Record<string, unknown>): AdminOrderListItem {
  const merchant = row.merchants as { business_name?: string } | null;
  const customer = row.users as { full_name?: string } | null;
  const deliveries = row.deliveries as
    | { status?: string; drivers?: { full_name?: string } | null }
    | Array<{ status?: string; drivers?: { full_name?: string } | null }>
    | null;
  const delivery = Array.isArray(deliveries) ? deliveries[0] : deliveries;
  const driver = delivery?.drivers as { full_name?: string } | null;

  return {
    id: row.id as string,
    orderNumber: row.order_number as string,
    customerName: customer?.full_name ?? "—",
    merchantName: merchant?.business_name ?? "—",
    driverName: driver?.full_name ?? null,
    status: row.status as string,
    totalSar: Number(row.total_sar),
    paymentMethod: row.payment_method as string,
    createdAt: row.created_at as string,
    deliveryStatus: delivery?.status ?? null,
  };
}

export function AdminOrdersListLive({
  locale,
  initialOrders,
}: {
  locale: string;
  initialOrders: AdminOrderListItem[];
}) {
  const ar = locale === "ar";
  const [orders, setOrders] = useState(initialOrders);
  const [revisions, setRevisions] = useState<Record<string, number>>({});

  const bump = useCallback((id: string) => {
    setRevisions((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
  }, []);

  useAdminOrdersRealtime({
    onInsert: async (row) => {
      const id = row.id as string;
      if (orders.some((o) => o.id === id)) return;
      const full = await fetchAdminOrderRow(id);
      if (!full) return;
      setOrders((prev) => [mapAdminRow(full as Record<string, unknown>), ...prev].slice(0, 100));
      bump(id);
    },
    onUpdate: async (row) => {
      const id = row.id as string;
      const full = await fetchAdminOrderRow(id);
      if (!full) return;
      const mapped = mapAdminRow(full as Record<string, unknown>);
      setOrders((prev) => prev.map((o) => (o.id === id ? mapped : o)));
      bump(id);
    },
  });

  return (
    <DataTable>
      <DataTableHead>
        <DataTableHeaderCell>{ar ? "الطلب" : "Order"}</DataTableHeaderCell>
        <DataTableHeaderCell>{ar ? "العميل" : "Customer"}</DataTableHeaderCell>
        <DataTableHeaderCell>{ar ? "المتجر" : "Merchant"}</DataTableHeaderCell>
        <DataTableHeaderCell>{ar ? "السائق" : "Driver"}</DataTableHeaderCell>
        <DataTableHeaderCell>{ar ? "الحالة" : "Status"}</DataTableHeaderCell>
        <DataTableHeaderCell>{ar ? "الإجمالي" : "Total"}</DataTableHeaderCell>
        <DataTableHeaderCell>{ar ? "الدفع" : "Payment"}</DataTableHeaderCell>
        <DataTableHeaderCell>{ar ? "التوصيل" : "Delivery"}</DataTableHeaderCell>
        <DataTableHeaderCell>{ar ? "التاريخ" : "Created"}</DataTableHeaderCell>
      </DataTableHead>
      <DataTableBody>
        {orders.map((order) => {
          const revision = revisions[order.id] ?? 0;
          return (
            <DataTableRow key={order.id}>
              <DataTableCell className="font-medium">{order.orderNumber}</DataTableCell>
              <DataTableCell>{order.customerName}</DataTableCell>
              <DataTableCell>{order.merchantName}</DataTableCell>
              <DataTableCell>{order.driverName ?? "—"}</DataTableCell>
              <DataTableCell>
                <span key={revision} className="inline-block animate-live-badge">
                  <OrderStatusBadge
                    status={order.status}
                    label={formatOrderStatus(order.status, locale)}
                  />
                </span>
              </DataTableCell>
              <DataTableCell>
                {formatSar(order.totalSar, ar ? "ar-SA" : "en-SA")}
              </DataTableCell>
              <DataTableCell className="text-xs">
                {formatPaymentMethod(order.paymentMethod, locale)}
              </DataTableCell>
              <DataTableCell className="text-xs">
                {order.deliveryStatus ?? "—"}
              </DataTableCell>
              <DataTableCell className="text-xs text-ink-muted">
                {new Date(order.createdAt).toLocaleString(ar ? "ar-SA" : "en-SA", {
                  dateStyle: "short",
                  timeStyle: "short",
                })}
              </DataTableCell>
            </DataTableRow>
          );
        })}
      </DataTableBody>
    </DataTable>
  );
}
