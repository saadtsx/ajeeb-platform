import { getTranslations } from "next-intl/server";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableHeaderCell,
  DataTableRow,
} from "@/components/dashboard/data-table";
import { AvailabilityBadge } from "@/components/dashboard/status-badge";
import { AdminMerchantSubscriptionActions } from "@/components/admin/admin-merchant-subscription-actions";
import { EmptyState } from "@/components/shared/empty-state";
import { CustomerVisibilityReadinessPanel } from "@/components/shared/customer-visibility-readiness-panel";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { formatSar } from "@/lib/utils";
import { getAdminSubscriptions } from "@/server/queries/admin-dashboard";

export default async function AdminSubscriptionsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("admin");
  const ar = locale === "ar";
  const subscriptions = await getAdminSubscriptions();

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("subscriptions")}
        description={
          ar
            ? "اشتراك شهري فقط — بدون عمولة. التفعيل يدوياً من الإدارة. أهلية الدفع ليست نفسها ظهور المتجر للعملاء."
            : "Monthly subscription only — no commission. Activated manually by admin. Checkout eligible is not the same as customer visibility."
        }
      />

      {!subscriptions.length ? (
        <EmptyState
          title={ar ? "لا توجد متاجر" : "No merchants"}
          description={
            ar
              ? "ستظهر المتاجر المسجلة هنا لإدارة الاشتراك."
              : "Registered merchants will appear here for subscription management."
          }
        />
      ) : (
        <DataTable>
          <DataTableHead>
            <DataTableHeaderCell>{ar ? "المتجر" : "Merchant"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "حالة المتجر" : "Store status"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "الخطة" : "Plan"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "سجل الاشتراك" : "Sub. record"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "تفعيل الطلبات" : "Checkout eligible"}</DataTableHeaderCell>
            <DataTableHeaderCell>
              {ar ? "ظهور العملاء" : "Customer visibility"}
            </DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "السعر" : "Price"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "البداية" : "Start"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "النهاية" : "End"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "إجراءات" : "Actions"}</DataTableHeaderCell>
          </DataTableHead>
          <DataTableBody>
            {subscriptions.map((sub) => (
              <DataTableRow key={sub.rowKey}>
                <DataTableCell className="font-medium">{sub.merchantName}</DataTableCell>
                <DataTableCell className="capitalize">{sub.merchantStatus}</DataTableCell>
                <DataTableCell className="capitalize">{sub.plan}</DataTableCell>
                <DataTableCell>
                  <Badge variant={sub.status === "active" ? "success" : "default"}>
                    {sub.status === "none"
                      ? ar
                        ? "لا يوجد سجل"
                        : "No record"
                      : sub.status}
                  </Badge>
                </DataTableCell>
                <DataTableCell>
                  <AvailabilityBadge
                    available={
                      sub.merchantStatus === "active" &&
                      sub.isMerchantSubscriptionActive
                    }
                    locale={locale}
                  />
                </DataTableCell>
                <DataTableCell>
                  <CustomerVisibilityReadinessPanel
                    locale={locale}
                    readiness={sub.visibility}
                    compact
                  />
                </DataTableCell>
                <DataTableCell>
                  {formatSar(sub.priceSar, ar ? "ar-SA" : "en-SA")}
                </DataTableCell>
                <DataTableCell className="text-xs text-ink-muted">
                  {sub.startsAt
                    ? new Date(sub.startsAt).toLocaleDateString(ar ? "ar-SA" : "en-SA")
                    : "—"}
                </DataTableCell>
                <DataTableCell className="text-xs text-ink-muted">
                  {sub.endsAt
                    ? new Date(sub.endsAt).toLocaleDateString(ar ? "ar-SA" : "en-SA")
                    : "—"}
                </DataTableCell>
                <DataTableCell>
                  <AdminMerchantSubscriptionActions
                    locale={locale}
                    merchantId={sub.merchantId}
                    merchantStatus={sub.merchantStatus}
                    isSubscriptionActive={sub.isMerchantSubscriptionActive}
                    visibilityInput={sub.visibilityInput}
                  />
                </DataTableCell>
              </DataTableRow>
            ))}
          </DataTableBody>
        </DataTable>
      )}
    </div>
  );
}
