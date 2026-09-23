import Link from "next/link";
import { ROLE_HOME_PATH, type UserRole } from "@/lib/auth/roles";
import { SignOutToLoginForm } from "@/components/shared/sign-out-to-login-form";
import { CustomerEmptyPanel } from "@/components/customer/customer-empty-panel";
import { UserIcon } from "@/components/ajeeb/icons";

function roleLabel(role: UserRole, ar: boolean): string {
  if (role === "admin") return ar ? "مسؤول" : "admin";
  if (role === "merchant") return ar ? "تاجر" : "merchant";
  if (role === "driver") return ar ? "سائق" : "driver";
  return role;
}

export function CheckoutWrongRole({
  locale,
  role,
  returnTo,
}: {
  locale: string;
  role: UserRole;
  returnTo: string;
}) {
  const ar = locale === "ar";
  const dashboardHref = `/${locale}${ROLE_HOME_PATH[role]}`;
  const label = roleLabel(role, ar);

  return (
    <CustomerEmptyPanel
      className="mt-5"
      icon={<UserIcon className="h-7 w-7" />}
      title={
        ar
          ? `أنت مسجّل الدخول كـ${label}.`
          : `You are signed in as an ${label}.`
      }
      description={
        ar
          ? "إتمام الطلب يتطلب حساب عميل. سجّل الخروج ثم ادخل كعميل للمتابعة."
          : "Checkout requires a customer account. Sign out and continue as a customer."
      }
      action={
        <div className="flex w-full max-w-sm flex-col items-center gap-3">
          <SignOutToLoginForm locale={locale} returnTo={returnTo} className="w-full">
            <button
              type="submit"
              className="w-full rounded-2xl bg-ajeeb px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-ajeeb-deep"
            >
              {ar ? "تسجيل الخروج والمتابعة كعميل" : "Sign out and continue as customer"}
            </button>
          </SignOutToLoginForm>
          <Link
            href={dashboardHref}
            className="text-sm font-bold text-ajeeb hover:underline"
          >
            {ar ? "الذهاب إلى لوحة التحكم" : "Go to my dashboard"}
          </Link>
        </div>
      }
    />
  );
}
