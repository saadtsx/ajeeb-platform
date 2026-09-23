import { getTranslations } from "next-intl/server";
import { DashboardSection } from "@/components/dashboard/dashboard-section";
import { MetricCard } from "@/components/dashboard/metric-card";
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
import { formatOrderStatus } from "@/lib/orders/display";
import {
  getAdminDashboardMetrics,
  getAdminOrderStatusBreakdown,
} from "@/server/queries/admin-dashboard";

export default async function AdminAnalyticsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("admin");
  const ar = locale === "ar";

  const [metrics, statusBreakdown] = await Promise.all([
    getAdminDashboardMetrics(),
    getAdminOrderStatusBreakdown(),
  ]);

  const completionRate =
    metrics.totalOrders > 0
      ? Math.round((metrics.completedOrders / metrics.totalOrders) * 100)
      : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("analytics")}
        description={
          ar
            ? "نظرة عامة على المنصة — ملخص رقمي للمقاييس الرئيسية"
            : "Platform overview — key metrics summary"
        }
      />

      <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label={ar ? "معدل إتمام الطلبات" : "Order completion rate"}
          value={`${completionRate}%`}
          hint={
            ar
              ? `${metrics.completedOrders} من ${metrics.totalOrders}`
              : `${metrics.completedOrders} of ${metrics.totalOrders}`
          }
          accent
        />
        <MetricCard
          label={ar ? "متاجر نشطة / إجمالي" : "Active / total merchants"}
          value={`${metrics.activeMerchants} / ${metrics.totalMerchants}`}
        />
        <MetricCard
          label={ar ? "منتجات المنصة" : "Platform products"}
          value={metrics.totalProducts}
        />
        <MetricCard
          label={ar ? "العملاء" : "Customers"}
          value={metrics.totalCustomers}
        />
      </div>

      <DashboardSection title={ar ? "توزيع حالات الطلب" : "Order status breakdown"}>
        {!statusBreakdown.length ? (
          <EmptyState
            title={ar ? "لا توجد طلبات بعد" : "No orders yet"}
            description={
              ar
                ? "ستظهر إحصائيات الحالات عند وجود طلبات."
                : "Status stats will appear when orders exist."
            }
          />
        ) : (
          <DataTable>
            <DataTableHead>
              <DataTableHeaderCell>{ar ? "الحالة" : "Status"}</DataTableHeaderCell>
              <DataTableHeaderCell>{ar ? "العدد" : "Count"}</DataTableHeaderCell>
              <DataTableHeaderCell>{ar ? "النسبة" : "Share"}</DataTableHeaderCell>
            </DataTableHead>
            <DataTableBody>
              {statusBreakdown.map((row) => (
                <DataTableRow key={row.status}>
                  <DataTableCell>
                    <OrderStatusBadge
                      status={row.status}
                      label={formatOrderStatus(row.status, locale)}
                    />
                  </DataTableCell>
                  <DataTableCell className="font-semibold">{row.count}</DataTableCell>
                  <DataTableCell className="text-ink-muted">
                    {metrics.totalOrders > 0
                      ? `${Math.round((row.count / metrics.totalOrders) * 100)}%`
                      : "—"}
                  </DataTableCell>
                </DataTableRow>
              ))}
            </DataTableBody>
          </DataTable>
        )}
      </DashboardSection>
    </div>
  );
}
