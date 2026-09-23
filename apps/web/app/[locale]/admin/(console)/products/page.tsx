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
import { formatSar } from "@/lib/utils";
import { getAdminProducts } from "@/server/queries/admin-dashboard";

export default async function AdminProductsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("admin");
  const ar = locale === "ar";
  const products = await getAdminProducts();

  return (
    <div className="space-y-4">
      <PageHeader title={t("products")} description={`${products.length}`} />

      {!products.length ? (
        <EmptyState
          title={ar ? "لا توجد منتجات" : "No products"}
          description={ar ? "ستظهر منتجات المتاجر هنا." : "Merchant catalog items will appear here."}
        />
      ) : (
        <DataTable>
          <DataTableHead>
            <DataTableHeaderCell>{ar ? "المنتج" : "Product"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "المتجر" : "Merchant"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "الفئة" : "Category"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "السعر" : "Price"}</DataTableHeaderCell>
            <DataTableHeaderCell>{ar ? "التوفر" : "Availability"}</DataTableHeaderCell>
          </DataTableHead>
          <DataTableBody>
            {products.map((product) => (
              <DataTableRow key={product.id}>
                <DataTableCell className="font-medium">{product.name}</DataTableCell>
                <DataTableCell>{product.merchantName}</DataTableCell>
                <DataTableCell>{product.categoryName ?? "—"}</DataTableCell>
                <DataTableCell>
                  {formatSar(product.priceSar, ar ? "ar-SA" : "en-SA")}
                </DataTableCell>
                <DataTableCell>
                  <AvailabilityBadge available={product.isAvailable} locale={locale} />
                </DataTableCell>
              </DataTableRow>
            ))}
          </DataTableBody>
        </DataTable>
      )}
    </div>
  );
}
