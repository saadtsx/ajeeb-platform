import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/admin/admin-login-form";
import { RoleAccessDenied } from "@/components/shared/role-access-denied";
import { getSessionUser } from "@/lib/auth/get-session";
import { ROLE_HOME_PATH } from "@/lib/auth/roles";
import { roleCanAccessPath, safeReturnToPath } from "@/lib/auth/return-to";

export default async function AdminLoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const { locale } = await params;
  const { returnTo } = await searchParams;
  const safeReturnTo = safeReturnToPath(returnTo);
  const user = await getSessionUser();

  if (user) {
    if (user.role === "admin") {
      if (safeReturnTo && roleCanAccessPath("admin", safeReturnTo)) {
        redirect(safeReturnTo);
      }
      redirect(`/${locale}${ROLE_HOME_PATH.admin}`);
    }

    return (
      <div>
        <RoleAccessDenied
          locale={locale}
          role={user.role}
          returnTo={safeReturnTo ?? `/${locale}/admin`}
        />
      </div>
    );
  }

  return (
    <div>
      <AdminLoginForm locale={locale} returnTo={safeReturnTo ?? undefined} />
      <p className="mt-6 text-center text-sm">
        <Link
          href={`/${locale}`}
          className="font-bold text-ajeeb transition-colors hover:text-ajeeb-deep"
        >
          {locale === "ar" ? "← العودة للموقع" : "← Back to site"}
        </Link>
      </p>
    </div>
  );
}
