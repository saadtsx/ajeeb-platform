import { DashboardSidebar } from "@/components/shared/dashboard-sidebar";
import { RoleAccessDenied } from "@/components/shared/role-access-denied";
import { protectDashboardLayout } from "@/lib/auth/protect-dashboard";
import type { Locale } from "@/lib/i18n/config";
import { getTranslations } from "next-intl/server";

export default async function DriverLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const access = await protectDashboardLayout(
    locale as Locale,
    ["driver"],
    `/${locale}/driver`
  );

  if (!access.allowed) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-surface-page p-4">
        <RoleAccessDenied
          locale={locale}
          role={access.user.role}
          returnTo={access.returnTo}
        />
      </div>
    );
  }

  const t = await getTranslations("driver");

  const items = [
    { href: "/driver", label: t("dashboard") },
    { href: "/driver/orders", label: t("activeDeliveries") },
    { href: "/driver/shifts", label: t("shifts") },
    { href: "/driver/history", label: t("history") },
  ];

  return (
    <div className="flex min-h-dvh bg-surface-page">
      <DashboardSidebar
        locale={locale}
        items={items}
        title={t("dashboard")}
        userName={access.user.fullName}
        userEmail={access.user.email}
      />
      <main className="flex-1 p-4 md:p-6">{children}</main>
    </div>
  );
}
