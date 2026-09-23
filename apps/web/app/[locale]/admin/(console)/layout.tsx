import { DashboardSidebar } from "@/components/shared/dashboard-sidebar";
import { RoleAccessDenied } from "@/components/shared/role-access-denied";
import { protectDashboardLayout } from "@/lib/auth/protect-dashboard";
import type { Locale } from "@/lib/i18n/config";
import { getTranslations } from "next-intl/server";

export default async function AdminLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const access = await protectDashboardLayout(
    locale as Locale,
    ["admin"],
    `/${locale}/admin`,
    { loginPath: `/${locale}/admin/login` }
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

  const t = await getTranslations("admin");

  const items = [
    { href: "/admin", label: t("dashboard") },
    { href: "/admin/merchants", label: t("merchants") },
    { href: "/admin/merchant-leads", label: t("merchantLeads") },
    { href: "/admin/orders", label: t("orders") },
    { href: "/admin/drivers", label: t("drivers") },
    { href: "/admin/categories", label: t("categories") },
    { href: "/admin/products", label: t("products") },
    { href: "/admin/subscriptions", label: t("subscriptions") },
    { href: "/admin/analytics", label: t("analytics") },
  ];

  return (
    <div className="flex min-h-dvh bg-surface-page">
      <DashboardSidebar
        locale={locale}
        items={items}
        title={t("dashboard")}
        userName={access.user.fullName}
        userEmail={access.user.email}
        signOutTo="admin"
      />
      <main className="flex-1 p-4 md:p-6">{children}</main>
    </div>
  );
}
