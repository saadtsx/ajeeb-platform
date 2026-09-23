import { MasterListCheckboxPanel } from "@/components/merchant/master-list-checkbox-panel";
import { PageHeader } from "@/components/shared/page-header";

export default async function DownloadMasterListNewPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const ar = locale === "ar";

  return (
    <div className="space-y-4">
      <PageHeader
        title={ar ? "القائمة الرئيسية" : "Master list"}
        description={
          ar
            ? "اختر منتجات من القائمة الرئيسية وحدّد السعر لإضافتها إلى متجرك"
            : "Pick products from the master list and set your price to add them to your store"
        }
      />
      <MasterListCheckboxPanel locale={locale} />
    </div>
  );
}
