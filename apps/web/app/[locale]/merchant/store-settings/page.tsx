import { getTranslations } from "next-intl/server";
import { MerchantStoreSettingsPanel } from "@/components/merchant/merchant-store-settings-panel";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { getSessionUser } from "@/lib/auth/get-session";
import { getActiveCategories } from "@/server/queries/categories";
import { getMerchantStoreSettingsForOwner } from "@/server/queries/merchant-store-settings";
import { createClient } from "@/lib/supabase/server";

export default async function MerchantStoreSettingsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("merchant");
  const ar = locale === "ar";
  const session = await getSessionUser();
  if (!session) return null;

  const [settings, categories] = await Promise.all([
    getMerchantStoreSettingsForOwner(session.id),
    getActiveCategories(),
  ]);

  if (!settings) {
    return (
      <Card>
        <CardContent className="p-6 text-sm">
          {ar ? "لا يوجد متجر مرتبط بحسابك" : "No store linked to your account"}
        </CardContent>
      </Card>
    );
  }

  const supabase = await createClient();
  const { data: isOpen } = await supabase.rpc("is_merchant_open", {
    p_merchant_id: settings.merchantId,
  } as never);

  return (
    <div className="space-y-6">
      <PageHeader title={t("storeSettings")} description={settings.businessName} />
      <MerchantStoreSettingsPanel
        locale={locale}
        initial={settings}
        categories={categories}
        isOpenNow={Boolean(isOpen)}
      />
    </div>
  );
}
