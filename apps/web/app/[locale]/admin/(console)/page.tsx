import { Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { DashboardListSkeleton } from "@/components/shared/dashboard-list-skeleton";
import { DashboardSection } from "@/components/dashboard/dashboard-section";
import { MetricCard } from "@/components/dashboard/metric-card";
import { MerchantStatusBadge } from "@/components/dashboard/status-badge";
import { AdminRecentOrdersLive } from "@/components/realtime/admin-recent-orders-live";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { formatSar } from "@/lib/utils";
import {
  getAdminDashboardMetrics,
  getAdminRecentMerchants,
  getAdminRecentOrders,
} from "@/server/queries/admin-dashboard";

export default async function AdminDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("admin");

  return (
    <div className="space-y-6">
      <PageHeader title={t("dashboard")} />
      <Suspense fallback={<DashboardListSkeleton />}>
        <AdminDashboardBody locale={locale} />
      </Suspense>
    </div>
  );
}

async function AdminDashboardBody({ locale }: { locale: string }) {
  const ar = locale === "ar";

  const [metrics, recentOrders, recentMerchants] = await Promise.all([
    getAdminDashboardMetrics(),
    getAdminRecentOrders(8),
    getAdminRecentMerchants(6),
  ]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 lg:grid-cols-4">
        <MetricCard label={ar ? "إجمالي المتاجر" : "Total merchants"} value={metrics.totalMerchants} accent />
        <MetricCard label={ar ? "متاجر معتمدة" : "Approved merchants"} value={metrics.activeMerchants} />
        <MetricCard label={ar ? "بانتظار الموافقة" : "Pending merchants"} value={metrics.pendingMerchants} />
        <MetricCard label={ar ? "إجمالي الطلبات" : "Total orders"} value={metrics.totalOrders} />
        <MetricCard label={ar ? "طلبات مكتملة" : "Completed orders"} value={metrics.completedOrders} />
        <MetricCard label={ar ? "سائقون نشطون" : "Active drivers"} value={metrics.activeDrivers} />
        <MetricCard label={ar ? "إجمالي المنتجات" : "Total products"} value={metrics.totalProducts} />
        <MetricCard label={ar ? "العملاء" : "Customers"} value={metrics.totalCustomers} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <AdminRecentOrdersLive locale={locale} initialOrders={recentOrders} />

        <DashboardSection
          title={ar ? "أحدث المتاجر" : "Recent merchants"}
          action={
            <Link href={`/${locale}/admin/merchants`} className="text-sm font-medium text-brand">
              {ar ? "عرض الكل" : "View all"}
            </Link>
          }
        >
          {!recentMerchants.length ? (
            <Card>
              <CardContent className="p-6 text-sm text-ink-muted">—</CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {recentMerchants.map((merchant) => (
                <Card key={merchant.id}>
                  <CardContent className="flex items-center justify-between gap-3 p-4">
                    <div>
                      <p className="font-semibold">{merchant.businessName}</p>
                      <p className="text-xs text-ink-muted">{merchant.city}</p>
                    </div>
                    <MerchantStatusBadge
                      status={merchant.status}
                      label={merchant.status}
                    />
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </DashboardSection>
      </div>
    </div>
  );
}
