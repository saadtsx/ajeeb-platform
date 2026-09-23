import { getTranslations } from "next-intl/server";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableHeaderCell,
  DataTableRow,
} from "@/components/dashboard/data-table";
import { DriverStatusBadge, AvailabilityBadge } from "@/components/dashboard/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { formatPhoneDisplay } from "@/lib/utils";
import { getAdminDrivers } from "@/server/queries/admin-dashboard";

export default async function AdminDriversPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("admin");
  const ar = locale === "ar";
  const drivers = await getAdminDrivers();

  return (
    <div className="space-y-4">
      <PageHeader title={t("drivers")} description={`${drivers.length}`} />

      {!drivers.length ? (
        <EmptyState
          title={ar ? "لا يوجد سائقون" : "No drivers"}
          description={ar ? "سيظهر السائقون المسجلون هنا." : "Registered drivers will appear here."}
        />
      ) : (
        <DataTable>
          <DataTableHead>
            <DataTableHeaderCell>{ar ? "الاسم" : "Name"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "الهاتف" : "Phone"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "الحالة" : "Status"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "متاح" : "Available"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "معينة" : "Assigned"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "مكتملة" : "Completed"}</DataTableHeaderCell>
          </DataTableHead>
          <DataTableBody>
            {drivers.map((driver) => (
              <DataTableRow key={driver.id}>
                <DataTableCell className="font-medium">{driver.fullName}</DataTableCell>
                <DataTableCell>{formatPhoneDisplay(driver.phone)}</DataTableCell>
                <DataTableCell>
                  <DriverStatusBadge status={driver.status} label={driver.status} />
                </DataTableCell>
                <DataTableCell>
                  <AvailabilityBadge available={driver.isAvailable} locale={locale} />
                </DataTableCell>
                <DataTableCell>{driver.assignedCount}</DataTableCell>
                <DataTableCell>{driver.completedCount}</DataTableCell>
              </DataTableRow>
            ))}
          </DataTableBody>
        </DataTable>
      )}
    </div>
  );
}
