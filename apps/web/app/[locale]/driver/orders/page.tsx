import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { DriverDeliveriesListLive } from "@/components/realtime/driver-deliveries-list-live";
import { Card, CardContent } from "@/components/ui/card";
import { getSessionUser } from "@/lib/auth/get-session";
import { getDriverByUserId } from "@/server/queries/drivers";
import { getDriverDeliveries } from "@/server/queries/deliveries";
import { getDriverShifts } from "@/server/queries/driver-shifts";
import { computeDriverOnline, saudiNow } from "@/lib/time/saudi";
import type { DriverDeliveryListItem } from "@/lib/realtime/types";

export default async function DriverOrdersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("driver");
  const session = await getSessionUser();
  if (!session) return null;

  const driver = await getDriverByUserId(session.id);
  if (!driver) {
    return (
      <div>
        <PageHeader title={t("activeDeliveries")} />
        <Card>
          <CardContent className="p-6 text-sm text-ink-muted">
            {locale === "ar" ? "لا يوجد حساب سائق." : "No driver profile found."}
          </CardContent>
        </Card>
      </div>
    );
  }

  const deliveries = await getDriverDeliveries(driver.id);
  const shifts = await getDriverShifts(driver.id);
  const onlineStatus = computeDriverOnline(driver.is_available, shifts, saudiNow());
  const initialDeliveries: DriverDeliveryListItem[] = deliveries.map((d) => ({
    orderId: d.orderId,
    orderNumber: d.orderNumber,
    merchantName: d.merchantName,
    merchantNameAr: d.merchantNameAr,
    deliveryAddress: d.deliveryAddress,
    totalSar: d.totalSar,
    orderStatus: d.orderStatus,
    deliveryStatus: d.deliveryStatus,
  }));

  return (
    <div className="space-y-4">
      <PageHeader title={t("activeDeliveries")} />
      {!deliveries.length && (
        <Card>
          <CardContent className="p-6 text-center text-sm text-ink-muted">
            {locale === "ar" ? "لا توجد توصيلات معينة." : "No assigned deliveries."}
          </CardContent>
        </Card>
      )}
      {!!deliveries.length && (
        <DriverDeliveriesListLive
          locale={locale}
          driverId={driver.id}
          initialDeliveries={initialDeliveries}
          driverOnline={onlineStatus.online}
        />
      )}
    </div>
  );
}
