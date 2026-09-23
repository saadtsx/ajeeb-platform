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
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { getAdminCategories } from "@/server/queries/admin-dashboard";

export default async function AdminCategoriesPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("admin");
  const ar = locale === "ar";
  const categories = await getAdminCategories();

  return (
    <div className="space-y-4">
      <PageHeader title={t("categories")} description={`${categories.length}`} />

      {!categories.length ? (
        <EmptyState
          title={ar ? "لا توجد فئات" : "No categories"}
          description={ar ? "ستظهر فئات الكتالوج هنا." : "Catalog categories will appear here."}
        />
      ) : (
        <DataTable>
          <DataTableHead>
            <DataTableHeaderCell>{ar ? "الاسم (ع)" : "Name (AR)"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "الاسم (E)" : "Name (EN)"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "المعرّف" : "Slug"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "نشط" : "Active"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "منتجات" : "Products"}</DataTableHeaderCell>
          </DataTableHead>
          <DataTableBody>
            {categories.map((category) => (
              <DataTableRow key={category.id}>
                <DataTableCell className="font-medium">{category.nameAr}</DataTableCell>
                <DataTableCell>{category.nameEn}</DataTableCell>
                <DataTableCell className="font-mono text-xs">{category.slug}</DataTableCell>
                <DataTableCell>
                  <AvailabilityBadge available={category.isActive} locale={locale} />
                </DataTableCell>
                <DataTableCell>{category.productsCount}</DataTableCell>
              </DataTableRow>
            ))}
          </DataTableBody>
        </DataTable>
      )}
    </div>
  );
}
