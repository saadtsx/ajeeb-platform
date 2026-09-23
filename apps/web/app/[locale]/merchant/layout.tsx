import { DashboardSidebar } from "@/components/shared/dashboard-sidebar";
import { MerchantApplicationPanel } from "@/components/merchant/merchant-application-panel";
import { RoleAccessDenied } from "@/components/shared/role-access-denied";
import { protectDashboardLayout } from "@/lib/auth/protect-dashboard";
import type { Locale } from "@/lib/i18n/config";
import { MerchantOrdersRealtimeProvider } from "@/lib/realtime/merchant-orders-context";
import { getMerchantForOwner } from "@/server/queries/merchants";
import { getTranslations } from "next-intl/server";

export default async function MerchantLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const access = await protectDashboardLayout(
    locale as Locale,
    ["merchant"],
    `/${locale}/merchant`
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

  const t = await getTranslations("merchant");
  let merchant = null;
  try {
    merchant = await getMerchantForOwner(access.user.id);
  } catch (err) {
    console.error("[merchant] getMerchantForOwner:", err);
  }
  const canUseDashboard = merchant?.status === "active";

  const items = [
    { href: "/merchant", label: t("dashboard"), hidden: !canUseDashboard },
    { href: "/merchant/onboarding", label: t("onboarding") },
    { href: "/merchant/orders", label: t("orders"), hidden: !canUseDashboard },
    { href: "/merchant/products", label: t("products"), hidden: !canUseDashboard },
    {
      href: "/merchant/upload-products",
      label: t("uploadProducts"),
      hidden: !canUseDashboard,
    },
    {
      href: "/merchant/download-master-list",
      label: t("downloadMasterList"),
      hidden: true,
    },
    {
      href: "/merchant/download-master-list-new",
      label: t("downloadMasterListNew"),
      hidden: !canUseDashboard,
    },
    { href: "/merchant/drivers", label: t("drivers"), hidden: !canUseDashboard },
    { href: "/merchant/add-driver", label: t("addDriver"), hidden: !canUseDashboard },
    { href: "/merchant/reports", label: t("reports"), hidden: !canUseDashboard },
    { href: "/merchant/radius", label: t("radius"), hidden: !canUseDashboard },
    {
      href: "/merchant/delivery-settings",
      label: t("deliverySettings"),
      hidden: !canUseDashboard,
    },
    {
      href: "/merchant/subscription",
      label: t("subscription"),
      hidden: !canUseDashboard,
    },
    {
      href: "/merchant/store-settings",
      label: t("storeSettings"),
      hidden: !canUseDashboard,
    },
  ];

  const shell = (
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

  if (merchant && !canUseDashboard) {
    return (
      <div className="flex min-h-dvh bg-surface-page">
        <DashboardSidebar
          locale={locale}
          items={items}
          title={t("dashboard")}
          userName={access.user.fullName}
          userEmail={access.user.email}
        />
        <main className="flex-1 p-4 md:p-6">
          <MerchantApplicationPanel
            locale={locale}
            merchantId={merchant.id}
            fallbackName={merchant.business_name}
            fallbackStatus={merchant.status}
          />
        </main>
      </div>
    );
  }

  if (!merchant) {
    return shell;
  }

  return (
    <MerchantOrdersRealtimeProvider merchantId={merchant.id} locale={locale}>
      {shell}
    </MerchantOrdersRealtimeProvider>
  );
}
