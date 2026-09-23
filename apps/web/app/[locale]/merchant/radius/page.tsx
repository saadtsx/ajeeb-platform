import { getTranslations } from "next-intl/server";
import { RadiusForm } from "@/components/merchant/radius-form";
import { DashboardSection } from "@/components/dashboard/dashboard-section";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { getSessionUser } from "@/lib/auth/get-session";
import { getMerchantForOwner, getMerchantById } from "@/server/queries/merchants";

export default async function MerchantRadiusPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("merchant");
  const ar = locale === "ar";
  const session = await getSessionUser();
  if (!session) return null;

  const owned = await getMerchantForOwner(session.id);
  if (!owned) {
    return (
      <Card>
        <CardContent className="p-6 text-sm">
          {ar ? "لا يوجد متجر مرتبط بحسابك" : "No store linked to your account"}
        </CardContent>
      </Card>
    );
  }

  const merchant = await getMerchantById(owned.id);
  if (!merchant) return null;

  return (
    <div className="space-y-6">
      <PageHeader title={t("radius")} description={merchant.business_name} />

      <Card className="border-brand/20 bg-brand-light/20">
        <CardContent className="p-4 text-sm text-ink-muted">
          {ar
            ? "يرى العملاء متجرك فقط إذا كان موقع التوصيل داخل نطاق الخدمة هذا."
            : "Customers only see your store if their delivery location is inside this radius."}
        </CardContent>
      </Card>

      <DashboardSection
        title={ar ? "نطاق الخدمة الحالي" : "Current service radius"}
        description={
          ar
            ? `المحدد حالياً: ${merchant.service_radius_km} كم`
            : `Currently set to ${merchant.service_radius_km} km`
        }
      >
        <RadiusForm locale={locale} currentRadiusKm={merchant.service_radius_km} />
      </DashboardSection>
    </div>
  );
}
