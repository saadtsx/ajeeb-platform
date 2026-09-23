import { AuthCard } from "@/components/auth/auth-card";
import { AuthExitLink } from "@/components/auth/auth-exit-link";
import { ForgotPasswordForm } from "@/components/customer/forgot-password-form";
import { getSessionUser } from "@/lib/auth/get-session";
import { ROLE_HOME_PATH } from "@/lib/auth/roles";
import { redirect } from "next/navigation";

export default async function ForgotPasswordPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const user = await getSessionUser();

  if (user) {
    const home = ROLE_HOME_PATH[user.role];
    redirect(home === "/" ? `/${locale}` : `/${locale}${home}`);
  }

  return (
    <div>
      <AuthCard>
        <ForgotPasswordForm locale={locale} />
      </AuthCard>
      <AuthExitLink locale={locale} />
    </div>
  );
}
