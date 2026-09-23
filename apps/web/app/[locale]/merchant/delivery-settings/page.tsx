import { getTranslations } from "next-intl/server";
import { DeliverySettingsForm } from "@/components/merchant/delivery-settings-form";
import { DashboardSection } from "@/components/dashboard/dashboard-section";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getSessionUser } from "@/lib/auth/get-session";
import { getMerchantForOwner, getMerchantById } from "@/server/queries/merchants";
import { createClient } from "@/lib/supabase/server";

export default async function MerchantDeliverySettingsPage({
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

  const supabase = await createClient();
  const { data: isOpen } = await supabase.rpc("is_merchant_open", {
    p_merchant_id: merchant.id,
  } as never);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("deliverySettings")}
        description={merchant.business_name}
      />

      <Card>
        <CardContent className="flex items-center justify-between p-4">
          <div>
            <p className="font-medium text-ink">
              {ar ? "حالة المتجر الآن" : "Store open status"}
            </p>
            <p className="text-sm text-ink-muted">
              {ar
                ? "يُحسب تلقائياً من ساعات العمل المحددة"
                : "Calculated automatically from configured opening hours"}
            </p>
          </div>
          <Badge variant={isOpen ? "success" : "warn"}>
            {isOpen ? (ar ? "مفتوح" : "Open") : ar ? "مغلق" : "Closed"}
          </Badge>
        </CardContent>
      </Card>

      <DashboardSection
        title={ar ? "تعديل إعدادات التوصيل" : "Edit delivery settings"}
      >
        <Card>
          <CardContent className="p-4">
            <DeliverySettingsForm
              locale={locale}
              initial={{
                deliveryFeeSar: Number(merchant.delivery_fee_sar),
                minOrderSar: Number(merchant.min_order_sar),
                freeDeliveryThresholdSar: Number(
                  merchant.free_delivery_threshold_sar
                ),
                avgDeliveryMinutes: merchant.avg_delivery_minutes,
              }}
            />
          </CardContent>
        </Card>
      </DashboardSection>
    </div>
  );
}
