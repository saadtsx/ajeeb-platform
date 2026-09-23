import { AuthCard } from "@/components/auth/auth-card";
import { AuthExitLink } from "@/components/auth/auth-exit-link";
import { AuthRolePreset } from "@/components/auth/auth-role-preset";
import { AuthRoleSegment } from "@/components/auth/auth-role-segment";
import { MerchantRegisterForm } from "@/components/merchant/merchant-register-form";
import { getActiveShopTypes } from "@/server/queries/shop-types";
import { getSessionUser } from "@/lib/auth/get-session";
import { getMerchantForOwner } from "@/server/queries/merchants";
import { redirect } from "next/navigation";

export default async function MerchantRegisterPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const [session, shopTypes] = await Promise.all([
    getSessionUser(),
    getActiveShopTypes(),
  ]);

  if (session) {
    if (session.role === "merchant") {
      const owned = await getMerchantForOwner(session.id);
      if (owned) {
        redirect(`/${locale}/merchant/onboarding`);
      }
    }
    redirect(`/${locale}/become-merchant`);
  }

  return (
    <div>
      <AuthRolePreset role="merchant" locale={locale} />
      <AuthRoleSegment locale={locale} />
      <AuthCard>
        <MerchantRegisterForm locale={locale} shopTypes={shopTypes} />
      </AuthCard>
      <AuthExitLink locale={locale} />
    </div>
  );
}
