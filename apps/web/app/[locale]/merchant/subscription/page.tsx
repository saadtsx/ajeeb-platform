import { getTranslations } from "next-intl/server";
import { DashboardSection } from "@/components/dashboard/dashboard-section";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getSessionUser } from "@/lib/auth/get-session";
import { formatSar } from "@/lib/utils";
import { getMerchantForOwner, getMerchantById } from "@/server/queries/merchants";
import { getMerchantSubscription } from "@/server/queries/merchant-dashboard";
import { getCustomerVisibilityReadinessForMerchant } from "@/server/queries/merchant-visibility";
import { CustomerVisibilityReadinessPanel } from "@/components/shared/customer-visibility-readiness-panel";

export default async function MerchantSubscriptionPage({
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

  const [subscription, visibility] = await Promise.all([
    getMerchantSubscription(merchant.id),
    getCustomerVisibilityReadinessForMerchant(merchant.id),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title={t("subscription")} description={merchant.business_name} />

      <Card className="border-brand/20 bg-brand-light/30">
        <CardContent className="space-y-2 p-6">
          <p className="text-lg font-bold text-brand">
            {ar ? "بدون عمولة — اشتراك شهري فقط" : "No commission. Monthly subscription only."}
          </p>
          <p className="text-sm text-ink-muted">
            {ar
              ? "نموذج Ajeeb للبقالات المحلية: اشتراك شهري ثابت بدون عمولة على الطلبات."
              : "Ajeeb model for local super markets: flat monthly subscription with zero order commission."}
          </p>
        </CardContent>
      </Card>

      <DashboardSection title={ar ? "حالة الاشتراك" : "Subscription status"}>
        <Card>
          <CardContent className="space-y-4 p-4">
            {visibility && (
              <CustomerVisibilityReadinessPanel
                locale={locale}
                readiness={visibility.visibility}
              />
            )}
            <div className="flex items-center justify-between">
              <span className="text-sm text-ink-muted">
                {ar ? "الاشتراك على المتجر" : "Store subscription flag"}
              </span>
              <Badge variant={merchant.is_subscription_active ? "success" : "warn"}>
                {merchant.is_subscription_active
                  ? ar
                    ? "نشط"
                    : "Active"
                  : ar
                    ? "غير نشط"
                    : "Inactive"}
              </Badge>
            </div>

            {subscription ? (
              <>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-ink-muted">{ar ? "الخطة" : "Plan"}</span>
                  <span className="font-medium capitalize">{subscription.plan}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-ink-muted">{ar ? "الحالة" : "Status"}</span>
                  <Badge variant={subscription.status === "active" ? "success" : "default"}>
                    {subscription.status}
                  </Badge>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-ink-muted">{ar ? "السعر الشهري" : "Monthly price"}</span>
                  <span className="font-medium">
                    {formatSar(subscription.price_sar, ar ? "ar-SA" : "en-SA")}
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-ink-muted">{ar ? "بداية الفترة" : "Period start"}</span>
                  <span>
                    {new Date(subscription.starts_at).toLocaleDateString(
                      ar ? "ar-SA" : "en-SA"
                    )}
                  </span>
                </div>
                {subscription.ends_at && (
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-ink-muted">{ar ? "نهاية الفترة" : "Period end"}</span>
                    <span>
                      {new Date(subscription.ends_at).toLocaleDateString(
                        ar ? "ar-SA" : "en-SA"
                      )}
                    </span>
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-ink-muted">
                {ar
                  ? "لا يوجد سجل اشتراك بعد. تواصل مع الإدارة لتفعيل الاشتراك."
                  : "No subscription record yet. Contact admin to activate your subscription."}
              </p>
            )}
          </CardContent>
        </Card>
      </DashboardSection>

      <p className="text-sm text-ink-muted">
        {ar
          ? "يتم تفعيل الاشتراك يدوياً من إدارة عجيب — لا يوجد دفع إلكتروني في التطبيق بعد."
          : "Subscription is activated manually by Ajeeb admin — in-app billing is not available yet."}
      </p>
    </div>
  );
}
