import { getTranslations } from "next-intl/server";
import { AdminMerchantActions } from "@/components/admin/admin-merchant-actions";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableHeaderCell,
  DataTableRow,
} from "@/components/dashboard/data-table";
import { MerchantStatusBadge, HoursOpenBadge } from "@/components/dashboard/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { CustomerVisibilityReadinessPanel } from "@/components/shared/customer-visibility-readiness-panel";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { isDemoEmail } from "@/lib/demo/accounts";
import { formatSar } from "@/lib/utils";
import { getAdminMerchants } from "@/server/queries/admin-dashboard";

export default async function AdminMerchantsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("admin");
  const ar = locale === "ar";
  const merchants = await getAdminMerchants();

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("merchants")}
        description={
          ar
            ? `${merchants.length} · الحالة المعتمدة ليست نفسها ظهور المتجر للعملاء`
            : `${merchants.length} · Approved status is not the same as customer visibility`
        }
      />

      {!merchants.length ? (
        <EmptyState
          title={ar ? "لا توجد متاجر" : "No merchants"}
          description={ar ? "ستظهر المتاجر المسجلة هنا." : "Registered merchants will appear here."}
        />
      ) : (
        <DataTable>
          <DataTableHead>
            <DataTableHeaderCell>{ar ? "المتجر" : "Store"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "المالك" : "Owner"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "الحالة" : "Status"}</DataTableHeaderCell>
            <DataTableHeaderCell>
              {ar ? "ظهور العملاء" : "Customer visibility"}
            </DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "مفتوح" : "Open"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "المدينة" : "City"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "النطاق" : "Radius"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "التوصيل" : "Delivery"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "الحد الأدنى" : "Min order"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "منتجات" : "Products"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "طلبات" : "Orders"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "إجراءات المتجر" : "Store actions"}</DataTableHeaderCell>
          </DataTableHead>
          <DataTableBody>
            {merchants.map((m) => (
              <DataTableRow key={m.id}>
                <DataTableCell className="font-medium">{m.businessName}</DataTableCell>
                <DataTableCell>
                  <div className="text-xs">
                    <p className="flex flex-wrap items-center gap-1">
                      <span>{m.ownerName ?? "—"}</span>
                      {isDemoEmail(m.ownerEmail) && (
                        <Badge variant="default" className="text-[10px]">
                          Demo
                        </Badge>
                      )}
                    </p>
                    <p className="text-ink-muted">{m.ownerEmail ?? ""}</p>
                  </div>
                </DataTableCell>
                <DataTableCell>
                  <MerchantStatusBadge status={m.status} label={m.status} />
                </DataTableCell>
                <DataTableCell>
                  <CustomerVisibilityReadinessPanel
                    locale={locale}
                    readiness={m.visibility}
                    compact
                  />
                </DataTableCell>
                <DataTableCell>
                  <HoursOpenBadge open={m.isOpen} locale={locale} />
                </DataTableCell>
                <DataTableCell>{m.city}</DataTableCell>
                <DataTableCell>
                  {m.serviceRadiusKm} {ar ? "كم" : "km"}
                </DataTableCell>
                <DataTableCell>
                  {formatSar(m.deliveryFeeSar, ar ? "ar-SA" : "en-SA")}
                </DataTableCell>
                <DataTableCell>
                  {formatSar(m.minOrderSar, ar ? "ar-SA" : "en-SA")}
                </DataTableCell>
                <DataTableCell>{m.productsCount}</DataTableCell>
                <DataTableCell>{m.ordersCount}</DataTableCell>
                <DataTableCell>
                  <AdminMerchantActions
                    locale={locale}
                    merchantId={m.id}
                    status={m.status}
                    visibilityInput={m.visibilityInput}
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
