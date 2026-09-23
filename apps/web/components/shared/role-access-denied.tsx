import Link from "next/link";
import { ShieldLockIcon } from "@/components/ajeeb/icons";
import { authPrimaryBtnCls } from "@/components/auth/auth-field-styles";
import { homeCard } from "@/lib/home-layout";
import { ROLE_HOME_PATH, type UserRole } from "@/lib/auth/roles";
import { SignOutToLoginForm } from "@/components/shared/sign-out-to-login-form";

export function RoleAccessDenied({
  locale,
  role,
  returnTo,
  description,
}: {
  locale: string;
  role: UserRole;
  returnTo: string;
  description?: string;
}) {
  const ar = locale === "ar";
  const dashboardHref = `/${locale}${ROLE_HOME_PATH[role]}`;

  return (
    <div
      className={`mx-auto flex max-w-lg flex-col items-center gap-4 px-6 py-10 text-center ${homeCard}`}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-ajeeb-lavender text-ajeeb">
        <ShieldLockIcon className="h-6 w-6" aria-hidden />
      </div>
      <div>
        <p className="text-base font-extrabold text-ajeeb-text">
          {ar
            ? "أنت مسجّل الدخول بحساب مختلف."
            : "You are signed in with a different role."}
        </p>
        <p className="mt-2 text-sm font-medium text-ajeeb-muted">
          {description ??
            (ar
              ? "يرجى تسجيل الخروج والدخول بالحساب المناسب للمتابعة."
              : "Please switch account to continue.")}
        </p>
      </div>
      <SignOutToLoginForm locale={locale} returnTo={returnTo} className="w-full">
        <button type="submit" className={authPrimaryBtnCls}>
          {ar ? "تسجيل الخروج" : "Sign out"}
        </button>
      </SignOutToLoginForm>
      <Link
        href={dashboardHref}
        className="text-sm font-bold text-ajeeb [@media(hover:hover)_and_(pointer:fine)]:hover:underline"
      >
        {ar ? "الذهاب إلى لوحة التحكم" : "Go to my dashboard"}
      </Link>
    </div>
  );
}
