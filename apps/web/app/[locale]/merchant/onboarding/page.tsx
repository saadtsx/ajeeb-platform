import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { MerchantApplicationPanel } from "@/components/merchant/merchant-application-panel";
import { PageHeader } from "@/components/shared/page-header";
import { CustomerVisibilityReadinessPanel } from "@/components/shared/customer-visibility-readiness-panel";
import { Card, CardContent } from "@/components/ui/card";
import { getSessionUser } from "@/lib/auth/get-session";
import { getMerchantForOwner } from "@/server/queries/merchants";
import { getCustomerVisibilityReadinessForMerchant } from "@/server/queries/merchant-visibility";

export default async function MerchantOnboardingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("merchant");
  const ar = locale === "ar";
  const session = await getSessionUser();
  const owned = session ? await getMerchantForOwner(session.id) : null;
  const visibility = owned
    ? await getCustomerVisibilityReadinessForMerchant(owned.id)
    : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title={t("onboarding")} />

      {owned ? (
        <>
          <MerchantApplicationPanel
            locale={locale}
            merchantId={owned.id}
            fallbackName={owned.business_name}
            fallbackStatus={owned.status}
          />
          {visibility && owned.status === "active" && (
            <CustomerVisibilityReadinessPanel
              locale={locale}
              readiness={visibility.visibility}
            />
          )}
        </>
      ) : (
        <Card>
          <CardContent className="space-y-4 p-6">
            <p className="text-sm text-ink-muted">
              {ar
                ? "لم يتم ربط متجر بحسابك بعد."
                : "No store is linked to your account yet."}
            </p>
            <Link
              href={`/${locale}/become-merchant`}
              className="inline-block rounded-xl bg-ajeeb px-6 py-3 text-sm font-bold text-white hover:bg-ajeeb-deep"
            >
              {ar ? "إنشاء متجر" : "Create your store"}
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
