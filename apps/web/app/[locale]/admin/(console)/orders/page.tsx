import { getTranslations } from "next-intl/server";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableHeaderCell,
  DataTableRow,
} from "@/components/dashboard/data-table";
import { OrderStatusBadge } from "@/components/dashboard/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { formatPaymentMethod, formatOrderStatus } from "@/lib/orders/display";
import { formatSar } from "@/lib/utils";
import { getAdminOrders } from "@/server/queries/admin-dashboard";

export default async function AdminOrdersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("admin");
  const ar = locale === "ar";
  const orders = await getAdminOrders();

  return (
    <div className="space-y-4">
      <PageHeader title={t("orders")} description={`${orders.length}`} />

      {!orders.length ? (
        <EmptyState
          title={ar ? "لا توجد طلبات" : "No orders"}
          description={ar ? "ستظهر طلبات المنصة هنا." : "Platform orders will appear here."}
        />
      ) : (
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
            <DataTableHeaderCell>{ar ? "الإثبات" : "Proof"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "التاريخ" : "Created"}</DataTableHeaderCell>
          </DataTableHead>
          <DataTableBody>
            {orders.map((order) => (
              <DataTableRow key={order.id}>
                <DataTableCell className="font-medium">{order.orderNumber}</DataTableCell>
                <DataTableCell>{order.customerName}</DataTableCell>
                <DataTableCell>{order.merchantName}</DataTableCell>
                <DataTableCell>{order.driverName ?? "—"}</DataTableCell>
                <DataTableCell>
                  <OrderStatusBadge
                    status={order.status}
                    label={formatOrderStatus(order.status, locale)}
                  />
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
                <DataTableCell className="text-xs">
                  {order.proofDownloadUrl ? (
                    <a
                      href={order.proofDownloadUrl}
                      className="inline-flex items-center gap-1 rounded-btn border border-line bg-lavender-menu px-2.5 py-1 font-bold text-brand transition-colors hover:bg-brand hover:text-white"
                    >
                      {ar ? "تنزيل" : "Download"}
                    </a>
                  ) : (
                    "—"
                  )}
                </DataTableCell>
                <DataTableCell className="text-xs text-ink-muted">
                  {new Date(order.createdAt).toLocaleString(
                    ar ? "ar-SA" : "en-SA",
                    { dateStyle: "short", timeStyle: "short" }
                  )}
                </DataTableCell>
              </DataTableRow>
            ))}
          </DataTableBody>
        </DataTable>
      )}
    </div>
  );
}
