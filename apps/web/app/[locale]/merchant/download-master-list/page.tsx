import { Suspense } from "react";
import { DownloadMasterListPanel } from "@/components/merchant/download-master-list-panel";
import { PageHeader } from "@/components/shared/page-header";
import { getSessionUser } from "@/lib/auth/get-session";
import { getMerchantForOwner } from "@/server/queries/merchants";

export default async function DownloadMasterListPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const ar = locale === "ar";

  return (
    <div className="space-y-4">
      <PageHeader
        title={ar ? "تنزيل القائمة الرئيسية" : "Download master list"}
        description={
          ar
            ? "صدّر الكتالوج المشترك مع متوسط الأسعار لإدخال تجار جدد"
            : "Export the shared catalog with mean prices for onboarding new merchants"
        }
      />
      <Suspense
        fallback={
          <div className="h-24 animate-pulse rounded-[20px] border border-line bg-surface" />
        }
      >
        <DownloadMasterListBody locale={locale} />
      </Suspense>
    </div>
  );
}

async function DownloadMasterListBody({ locale }: { locale: string }) {
  const session = await getSessionUser();
  const merchant = session ? await getMerchantForOwner(session.id) : null;
  return (
    <DownloadMasterListPanel
      locale={locale}
      businessName={merchant?.business_name ?? "merchant"}
    />
  );
}
