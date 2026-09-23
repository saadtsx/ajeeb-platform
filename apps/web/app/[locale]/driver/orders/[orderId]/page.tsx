import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { formatSar } from "@/lib/utils";
import { getSessionUser } from "@/lib/auth/get-session";
import { getDriverByUserId } from "@/server/queries/drivers";
import { getDriverDeliveryDetail } from "@/server/queries/deliveries";
import { getDriverShifts } from "@/server/queries/driver-shifts";
import { computeDriverOnline, saudiNow } from "@/lib/time/saudi";
import { MapsLink } from "@/components/shared/maps-link";
import { DriverDeliveryLiveProvider } from "@/lib/realtime/driver-delivery-context";
import { DriverDeliveryActionsLive } from "@/components/realtime/driver-delivery-actions-live";
import { DriverProofUpload } from "@/components/driver/proof-upload";
import type { DeliveryStatus } from "@/lib/deliveries/statuses";

function paymentLabel(method: string, locale: string) {
  if (method === "cash_or_pos_on_delivery") {
    return locale === "ar" ? "نقداً / نقاط البيع عند التسليم" : "Cash / POS on delivery";
  }
  return method;
}

export default async function DriverOrderDetailPage({
  params,
}: {
  params: Promise<{ locale: string; orderId: string }>;
}) {
  const { locale, orderId } = await params;
  const session = await getSessionUser();
  if (!session) return null;

  const driver = await getDriverByUserId(session.id);
  if (!driver) notFound();

  const data = await getDriverDeliveryDetail(driver.id, orderId);
  if (!data) notFound();

  const shifts = await getDriverShifts(driver.id);
  const onlineStatus = computeDriverOnline(driver.is_available, shifts, saudiNow());

  const merchantName =
    locale === "ar" && data.merchant.nameAr
      ? data.merchant.nameAr
      : data.merchant.name;

  const showProofUpload =
    data.delivery.status === "arrived_at_customer" ||
    data.delivery.proofImageUrl != null;

  return (
    <DriverDeliveryLiveProvider
      orderId={orderId}
      initialStatus={data.delivery.status as DeliveryStatus}
    >
      <div className="space-y-4">
      <PageHeader
        title={data.order.orderNumber}
        description={merchantName}
      />

      <Card>
        <CardContent className="space-y-2 p-4 text-sm">
          <p className="font-bold">
            {locale === "ar" ? "استلام من المتجر" : "Pickup from store"}
          </p>
          <p>{merchantName}</p>
          <p className="text-ink-muted">
            {data.merchant.addressLine}, {data.merchant.city}
          </p>
          <p>{data.merchant.phone}</p>
          <MapsLink
            lat={data.merchant.lat}
            lng={data.merchant.lng}
            label={
              locale === "ar" ? "فتح الخريطة للمتجر" : "Open map to store"
            }
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2 p-4 text-sm">
          <p className="font-bold">
            {locale === "ar" ? "التسليم للعميل" : "Deliver to customer"}
          </p>
          <p>{data.customer.name}</p>
          <p>{data.customer.phone}</p>
          <p className="text-ink-muted">{data.order.deliveryAddress}</p>
          <MapsLink
            lat={data.customer.lat}
            lng={data.customer.lng}
            label={
              locale === "ar" ? "فتح الخريطة للعميل" : "Open map to customer"
            }
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-2 p-4 text-sm">
          <p className="font-bold">
            {locale === "ar" ? "المنتجات" : "Items"}
          </p>
          {(data.items as Array<Record<string, unknown>>).map((item, i) => (
            <div key={i} className="flex justify-between">
              <span>
                {item.product_name as string} × {item.quantity as number}
              </span>
              <span>
                {formatSar(
                  Number(item.line_total_sar),
                  locale === "ar" ? "ar-SA" : "en-SA"
                )}
              </span>
            </div>
          ))}
          <div className="flex justify-between font-bold pt-2">
            <span>{locale === "ar" ? "الإجمالي" : "Total"}</span>
            <span>
              {formatSar(
                data.order.totalSar,
                locale === "ar" ? "ar-SA" : "en-SA"
              )}
            </span>
          </div>
          <p className="text-ink-muted">
            {locale === "ar" ? "الدفع" : "Payment"}:{" "}
            {paymentLabel(data.order.paymentMethod, locale)}
          </p>
        </CardContent>
      </Card>

      <Card className="border-brand-light bg-brand-light/20">
        <CardContent className="p-4 text-sm">
          {locale === "ar"
            ? "الفاتورة الرسمية من نظام نقاط البيع/المحاسبة الخاص بالتاجر."
            : "Official invoice is provided by the merchant from their own POS system."}
        </CardContent>
      </Card>

      {showProofUpload && (
        <DriverProofUpload
          locale={locale}
          orderId={orderId}
          existingProofUrl={data.delivery.proofImageUrl}
        />
      )}

      <DriverDeliveryActionsLive
        locale={locale}
        orderId={orderId}
        orderReadyForPickup={data.order.readyForPickup}
        hasProof={Boolean(data.delivery.proofImageUrl)}
        driverOnline={onlineStatus.online}
      />
      </div>
    </DriverDeliveryLiveProvider>
  );
}
