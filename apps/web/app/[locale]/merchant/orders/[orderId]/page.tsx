import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/auth/get-session";
import { PageHeader } from "@/components/shared/page-header";
import { MerchantOrderActionsLive } from "@/components/realtime/merchant-order-actions-live";
import { MerchantDriverAssignLive } from "@/components/realtime/merchant-driver-assign-live";
import { MerchantOrderStatusLive } from "@/components/realtime/merchant-order-status-live";
import { MerchantOrderLiveProvider } from "@/lib/realtime/merchant-order-context";
import type { MerchantDeliverySnapshot } from "@/lib/realtime/types";
import { Card, CardContent } from "@/components/ui/card";
import { formatSar } from "@/lib/utils";
import { getMerchantForOwner } from "@/server/queries/merchants";
import { getMerchantOrder } from "@/server/queries/orders";
import { getOrderCollaboration } from "@/server/queries/order-collaboration";
import { OrderCollaborationLive } from "@/components/orders/order-collaboration-live";
import { getMerchantReadyForPickupState } from "@/lib/orders/collaboration";
import { getMerchantAssignableDrivers } from "@/server/queries/drivers";
import { getDeliveryForMerchantOrder } from "@/server/queries/deliveries";
import { DELIVERY_STATUS_LABELS, canTransferDelivery } from "@/lib/deliveries/statuses";
import type { DeliveryStatus } from "@/lib/deliveries/statuses";

function DownloadIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <polyline points="7 10 12 15 17 10" />
      <line x1="12" y1="15" x2="12" y2="3" />
    </svg>
  );
}

export default async function MerchantOrderDetailPage({
  params,
}: {
  params: Promise<{ locale: string; orderId: string }>;
}) {
  const { locale, orderId } = await params;
  const session = await getSessionUser();
  if (!session) return null;

  const merchant = await getMerchantForOwner(session.id);
  if (!merchant) notFound();

  const m = merchant as { id: string };
  const data = await getMerchantOrder(orderId, m.id);
  if (!data) notFound();
  const collaboration = await getOrderCollaboration(orderId, locale);

  const order = data.order as Record<string, unknown>;
  const customer = order.users as { full_name?: string; phone?: string } | null;
  const delivery = await getDeliveryForMerchantOrder(orderId);
  const drivers = await getMerchantAssignableDrivers(m.id);
  const hasActiveDelivery =
    delivery != null && delivery.status !== "failed_delivery";
  const showTransferHint =
    delivery != null &&
    canTransferDelivery(delivery.status) &&
    delivery.driverIsOnline === false;

  const readyForPickup = collaboration
    ? getMerchantReadyForPickupState({
        status: collaboration.status,
        belowMinOrder: collaboration.belowMinOrder,
        items: collaboration.items,
        draftSubstitutions: collaboration.draftSubstitutions,
        pendingSubstitutions: collaboration.pendingSubstitutions,
        resolvedQtyRevisions: collaboration.resolvedQtyRevisions,
        messages: collaboration.messages,
      })
    : { blocked: false as const };

  const initialDelivery: MerchantDeliverySnapshot | null = delivery
    ? {
        id: delivery.id,
        status: delivery.status as DeliveryStatus,
        driverName: delivery.driverName,
        driverPhone: delivery.driverPhone,
        deliveredAt: delivery.deliveredAt,
        proofImageUrl: delivery.proofImageUrl,
      }
    : null;

  return (
    <MerchantOrderLiveProvider
      orderId={orderId}
      initialStatus={order.status as string}
      initialDelivery={initialDelivery}
    >
    <div className="space-y-4">
      <PageHeader
        title={order.order_number as string}
        description={customer?.full_name ?? "Customer"}
      />
      <Card>
        <CardContent className="space-y-2 p-4 text-sm">
          <div className="flex justify-between gap-3">
            <span>{locale === "ar" ? "الحالة" : "Status"}</span>
            <MerchantOrderStatusLive locale={locale} />
          </div>
          <p>{customer?.phone}</p>
          <p className="text-ink-muted">{order.delivery_address_text as string}</p>
          <p className="font-bold">
            {formatSar(Number(order.total_sar), locale === "ar" ? "ar-SA" : "en-SA")}
          </p>
        </CardContent>
      </Card>

      {delivery && (
        <Card>
          <CardContent className="space-y-2 p-4 text-sm">
            <p className="font-bold">
              {locale === "ar" ? "التوصيل" : "Delivery"}
            </p>
            <p>
              {locale === "ar" ? "السائق" : "Driver"}:{" "}
              {delivery.driverName ?? "—"} · {delivery.driverPhone ?? ""}
            </p>
            <p>
              {locale === "ar" ? "حالة التوصيل" : "Delivery status"}:{" "}
              {DELIVERY_STATUS_LABELS[delivery.status as DeliveryStatus][
                locale === "ar" ? "ar" : "en"
              ]}
            </p>
            {showTransferHint && (
              <p className="rounded-panel border border-status-warn/40 bg-amber-50 px-3 py-2 text-xs font-semibold text-status-warn">
                {locale === "ar"
                  ? "السائق غير متصل — يمكنك نقل الطلب إلى سائق متصل أدناه."
                  : "Driver is offline — you can transfer this order to an online driver below."}
              </p>
            )}
            {delivery.deliveredAt && (
              <p className="text-ink-muted">
                {locale === "ar" ? "تم التسليم" : "Delivered"}:{" "}
                {new Date(delivery.deliveredAt).toLocaleString(
                  locale === "ar" ? "ar-SA" : "en-SA"
                )}
              </p>
            )}
            {delivery.proofImageUrl && (
              <div className="space-y-2">
                <p className="font-semibold">
                  {locale === "ar" ? "إثبات التسليم" : "Delivery proof"}
                </p>
                <div className="flex justify-center rounded-panel border border-line bg-surface-alt p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={delivery.proofImageUrl}
                    alt="Delivery proof"
                    className="max-h-64 w-auto max-w-full rounded-panel object-contain"
                  />
                </div>
                {delivery.proofDownloadUrl && (
                  <a
                    href={delivery.proofDownloadUrl}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-btn border border-line bg-lavender-menu px-4 text-sm font-bold text-brand transition-colors hover:bg-brand hover:text-white"
                  >
                    <DownloadIcon />
                    {locale === "ar" ? "تنزيل الإثبات" : "Download proof"}
                  </a>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <section className="space-y-2">
        {(data.items as Array<Record<string, unknown>>).map((item, i) => (
          <Card key={i}>
            <CardContent className="flex justify-between p-3 text-sm">
              <span>
                {item.product_name as string} × {item.quantity as number}
              </span>
              <span>
                {formatSar(Number(item.line_total_sar), locale === "ar" ? "ar-SA" : "en-SA")}
              </span>
            </CardContent>
          </Card>
        ))}
      </section>

      {collaboration ? (
        <Card>
          <CardContent className="p-4">
            <OrderCollaborationLive
              locale={locale}
              orderId={orderId}
              role="merchant"
              status={collaboration.status}
              customerActionRequired={collaboration.customerActionRequired}
              belowMinOrder={collaboration.belowMinOrder}
              minOrderSar={collaboration.minOrderSar}
              subtotalSar={collaboration.subtotalSar}
              items={collaboration.items}
              messages={collaboration.messages}
              pendingSubstitutions={collaboration.pendingSubstitutions}
              draftSubstitutions={collaboration.draftSubstitutions}
              resolvedQtyRevisions={collaboration.resolvedQtyRevisions}
              catalog={collaboration.catalog}
              merchantId={collaboration.merchantId}
            />
          </CardContent>
        </Card>
      ) : null}

      <MerchantOrderActionsLive
        locale={locale}
        orderId={orderId}
        readyForPickupBlocked={readyForPickup.blocked}
        readyForPickupBlockReason={readyForPickup.reason}
      />

      <MerchantDriverAssignLive
        locale={locale}
        orderId={orderId}
        drivers={drivers}
        initialHasDelivery={hasActiveDelivery}
        initialDelivery={
          delivery?.driverId
            ? {
                driverId: delivery.driverId,
                driverName: delivery.driverName,
                status: delivery.status,
                driverIsOnline: delivery.driverIsOnline,
              }
            : null
        }
      />
    </div>
    </MerchantOrderLiveProvider>
  );
}
