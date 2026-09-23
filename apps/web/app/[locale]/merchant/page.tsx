import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { DashboardListSkeleton } from "@/components/shared/dashboard-list-skeleton";
import { DashboardSection } from "@/components/dashboard/dashboard-section";
import { MetricCard } from "@/components/dashboard/metric-card";
import { QuickActionCard } from "@/components/dashboard/quick-action-card";
import {
  MerchantNewOrdersMetricLive,
  MerchantRecentOrdersLive,
} from "@/components/realtime/merchant-dashboard-live";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getSessionUser } from "@/lib/auth/get-session";
import { formatOrderStatus } from "@/lib/orders/display";
import { formatSar } from "@/lib/utils";
import { getMerchantForOwner } from "@/server/queries/merchants";
import { getMerchantDashboard } from "@/server/queries/merchant-dashboard";
import { getCustomerVisibilityReadinessForMerchant } from "@/server/queries/merchant-visibility";
import { CustomerVisibilityReadinessPanel } from "@/components/shared/customer-visibility-readiness-panel";

export default async function MerchantDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("merchant");

  return (
    <div className="space-y-6">
      <PageHeader title={t("dashboard")} />
      <Suspense fallback={<DashboardListSkeleton />}>
        <MerchantDashboardBody locale={locale} />
      </Suspense>
    </div>
  );
}

async function MerchantDashboardBody({ locale }: { locale: string }) {
  const t = await getTranslations("merchant");
  const ar = locale === "ar";
  const session = await getSessionUser();
  if (!session) return null;

  const merchant = await getMerchantForOwner(session.id);
  if (!merchant) {
    return (
      <Card>
        <CardContent className="p-6 text-sm">
          {ar ? "لا يوجد متجر مرتبط بحسابك" : "No store linked to your account"}
        </CardContent>
      </Card>
    );
  }

  const dashboard = await getMerchantDashboard(merchant.id);
  if (!dashboard?.merchant) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-ink-muted">
          {ar
            ? "تعذّر تحميل بيانات المتجر. حدّث الصفحة أو أكمل إعداد المتجر."
            : "Could not load store data. Refresh the page or finish store setup."}
        </CardContent>
      </Card>
    );
  }

  const visibility = await getCustomerVisibilityReadinessForMerchant(merchant.id);

  const { metrics, recentOrders, statusSummary, isOpen } = dashboard;
  const m = dashboard.merchant;

  return (
    <div className="space-y-6">
      <p className="-mt-4 text-sm text-ink-muted">{m.business_name}</p>

      <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 lg:grid-cols-4">
        <MerchantNewOrdersMetricLive
          locale={locale}
          initialNewOrders={metrics.newOrders}
        />
        <MetricCard label={ar ? "طلبات نشطة" : "Active orders"} value={metrics.activeOrders} />
        <MetricCard label={ar ? "مكتملة" : "Completed"} value={metrics.completedOrders} />
        <MetricCard label={ar ? "طلبات اليوم" : "Today's orders"} value={metrics.todayOrders} />
        <MetricCard label={ar ? "جاهز للاستلام" : "Ready for pickup"} value={metrics.readyForPickup} />
        <MetricCard label={ar ? "توصيلات معينة" : "Assigned deliveries"} value={metrics.assignedDeliveries} />
        <MetricCard label={ar ? "منتجات نشطة" : "Active products"} value={metrics.activeProducts} />
        <MetricCard
          label={ar ? "قيمة الطلبات النشطة" : "Active order value"}
          value={formatSar(metrics.estimatedOrderValue, ar ? "ar-SA" : "en-SA")}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <MerchantRecentOrdersLive
            locale={locale}
            initialRecentOrders={recentOrders}
          />

          <DashboardSection title={ar ? "ملخص حالات الطلب" : "Order status summary"}>
            <Card>
              <CardContent className="flex flex-wrap gap-2 p-4">
                {Object.keys(statusSummary).length === 0 ? (
                  <p className="text-sm text-ink-muted">—</p>
                ) : (
                  Object.entries(statusSummary).map(([status, count]) => (
                    <Badge key={status} variant="muted">
                      {formatOrderStatus(status, locale)}: {count}
                    </Badge>
                  ))
                )}
              </CardContent>
            </Card>
          </DashboardSection>
        </div>

        <div className="space-y-6">
          <DashboardSection title={ar ? "حالة المتجر" : "Store status"}>
            <Card>
              <CardContent className="space-y-3 p-4">
                {visibility && (
                  <CustomerVisibilityReadinessPanel
                    locale={locale}
                    readiness={visibility.visibility}
                  />
                )}
                <div className="flex items-center justify-between">
                  <span className="text-sm text-ink-muted">
                    {ar ? "الحالة" : "Status"}
                  </span>
                  <Badge variant={isOpen ? "success" : "warn"}>
                    {isOpen
                      ? ar
                        ? "مفتوح"
                        : "Open"
                      : ar
                        ? "مغلق"
                        : "Closed"}
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-ink-muted">{ar ? "المدينة" : "City"}</span>
                  <span>{m.city}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-ink-muted">
                    {ar ? "نطاق الخدمة" : "Service radius"}
                  </span>
                  <span>
                    {m.service_radius_km} {ar ? "كم" : "km"}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-ink-muted">
                    {ar ? "الاشتراك" : "Subscription"}
                  </span>
                  <Badge variant={m.is_subscription_active ? "success" : "muted"}>
                    {m.is_subscription_active
                      ? ar
                        ? "نشط"
                        : "Active"
                      : ar
                        ? "غير نشط"
                        : "Inactive"}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          </DashboardSection>

          <DashboardSection title={ar ? "إجراءات سريعة" : "Quick actions"}>
            <div className="grid gap-2">
              <QuickActionCard
                href={`/${locale}/merchant/orders`}
                title={t("orders")}
                description={ar ? "متابعة الطلبات" : "Track incoming orders"}
              />
              <QuickActionCard
                href={`/${locale}/merchant/products`}
                title={t("products")}
                description={ar ? "إدارة المنتجات" : "Manage your catalog"}
              />
              <QuickActionCard
                href={`/${locale}/merchant/store-settings`}
                title={t("storeSettings")}
              />
              <QuickActionCard
                href={`/${locale}/merchant/radius`}
                title={t("radius")}
              />
              <QuickActionCard
                href={`/${locale}/merchant/delivery-settings`}
                title={t("deliverySettings")}
              />
            </div>
          </DashboardSection>
        </div>
      </div>
    </div>
  );
}
