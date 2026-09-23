import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/customer/auth-form";
import { CheckoutWrongRole } from "@/components/customer/checkout-wrong-role";
import { RoleAccessDenied } from "@/components/shared/role-access-denied";
import { getSessionUser } from "@/lib/auth/get-session";
import { ROLE_HOME_PATH } from "@/lib/auth/roles";
import { roleCanAccessPath, safeReturnToPath } from "@/lib/auth/return-to";

export default async function LoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ returnTo?: string; registered?: string; reset?: string }>;
}) {
  const { locale } = await params;
  const { returnTo, registered, reset } = await searchParams;
  const safeReturnTo = safeReturnToPath(returnTo);

  let user = null;
  try {
    user = await getSessionUser();
  } catch (err) {
    console.error("[auth] login page session:", err);
  }

  if (user) {
    if (safeReturnTo) {
      if (roleCanAccessPath(user.role, safeReturnTo)) {
        redirect(safeReturnTo);
      }
      if (safeReturnTo.includes("/checkout")) {
        return (
          <div>
            <CheckoutWrongRole
              locale={locale}
              role={user.role}
              returnTo={safeReturnTo}
            />
            <p className="mt-4 text-center text-sm">
              <Link
                href={`/${locale}`}
                className="font-bold text-ajeeb transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:text-ajeeb-deep"
              >
                {locale === "ar" ? "العودة للتسوق" : "Back to shopping"}
              </Link>
            </p>
          </div>
        );
      }
      return (
        <div>
          <RoleAccessDenied
            locale={locale}
            role={user.role}
            returnTo={safeReturnTo}
          />
          <p className="mt-4 text-center text-sm">
            <Link
              href={`/${locale}`}
              className="font-bold text-ajeeb transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:text-ajeeb-deep"
            >
              {locale === "ar" ? "العودة للتسوق" : "Back to shopping"}
            </Link>
          </p>
        </div>
      );
    }

    const home = ROLE_HOME_PATH[user.role];
    redirect(home === "/" ? `/${locale}` : `/${locale}${home}`);
  }

  return (
    <AuthForm
      locale={locale}
      returnTo={safeReturnTo ?? undefined}
      registered={registered}
      passwordReset={reset === "1"}
    />
  );
}
