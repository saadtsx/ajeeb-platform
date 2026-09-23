import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { UploadProductsPanel } from "@/components/merchant/upload-products-panel";

export default async function MerchantUploadProductsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const isAr = locale === "ar";

  return (
    <div className="space-y-4">
      <PageHeader
        title={isAr ? "رفع المنتجات" : "Upload products"}
        description={
          isAr
            ? "استورد منتجاتك من ملف Excel/CSV. تُضاف مباشرة إلى متجرك."
            : "Import your products from an Excel/CSV file. They go straight into your store."
        }
      />
      <p className="text-sm text-ink-muted">
        <Link
          href={`/${locale}/merchant/products`}
          className="font-bold text-ajeeb hover:underline"
        >
          {isAr
            ? "إدارة السعر والمخزون والأحجام في منتجات متجري ←"
            : "Manage price, stock & pack sizes on Products →"}
        </Link>
      </p>
      <UploadProductsPanel locale={locale} />
    </div>
  );
}
