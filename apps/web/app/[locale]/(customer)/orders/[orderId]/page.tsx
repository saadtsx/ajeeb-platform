import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth/require-role";
import type { Locale } from "@/lib/i18n/config";
import { OrderPlacedBanner } from "@/components/customer/order-placed-banner";
import {
  CustomerOrderLiveProvider,
  CustomerOrderLiveStatus,
  CustomerOrderLiveTimeline,
  CustomerOrderLiveDriverCard,
} from "@/components/realtime/customer-order-live";
import { formatSar } from "@/lib/utils";
import { getCustomerOrder } from "@/server/queries/orders";
import { getOrderCollaboration } from "@/server/queries/order-collaboration";
import { OrderCollaborationLive } from "@/components/orders/order-collaboration-live";
import {
  customerStoreDisplayName,
  formatPaymentMethod,
} from "@/lib/orders/display";
import type { HistoryEntry } from "@/lib/realtime/types";
import { formatCollaborationEvent } from "@/lib/orders/collaboration";
import { homeCard, homeSectionTitle } from "@/lib/home-layout";
import { ClockIcon, PinIcon, StoreIcon, OrdersIcon, ChevronIcon } from "@/components/ajeeb/icons";
import { CustomerEmptyPanel } from "@/components/customer/customer-empty-panel";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ locale: string; orderId: string }>;
}) {
  const { locale, orderId } = await params;
  const ar = locale === "ar";
  const sar = ar ? "ar-SA" : "en-SA";
  await requireRole(["customer"], locale as Locale, {
    returnTo: `/${locale}/orders/${orderId}`,
  });

  // getOrderCollaboration only needs orderId/locale, same as getCustomerOrder
  // — no reason to wait for the order to resolve before starting it too.
  const [data, collaboration] = await Promise.all([
    getCustomerOrder(orderId),
    getOrderCollaboration(orderId, locale),
  ]);
  if (!data.ok && data.notFound) notFound();
  if (!data.ok) {
    return (
      <div className="mx-auto w-full max-w-3xl">
        <CustomerEmptyPanel
          icon={<OrdersIcon className="h-7 w-7" />}
          title={ar ? "تعذر تحميل الطلب" : "Couldn’t load this order"}
          description={
            ar
              ? "حدث خطأ أثناء جلب تفاصيل الطلب. حاول مرة أخرى."
              : "Something went wrong while loading this order. Please try again."
          }
          action={
            <Link
              href={`/${locale}/orders`}
              className="inline-flex min-h-11 items-center gap-1 rounded-2xl bg-ajeeb px-5 py-2.5 text-sm font-bold text-white hover:bg-ajeeb-deep"
            >
              <ChevronIcon className="h-3.5 w-3.5 rotate-180 rtl:rotate-0" />
              {ar ? "العودة للطلبات" : "Back to orders"}
            </Link>
          }
        />
      </div>
    );
  }

  const order = data.order as Record<string, unknown>;
  const merchants = order.merchants as {
    business_name?: string | null;
    business_name_ar?: string | null;
  } | null;
  const storeName = customerStoreDisplayName(merchants, locale);
  const merchantId = (order.merchant_id as string | null) ?? null;
  const storeHref = merchantId ? `/${locale}/stores/${merchantId}` : null;
  const driver = order.drivers as {
    full_name?: string;
    phone?: string;
  } | null;
  const initialDriverId = (order.driver_id as string | null) ?? null;
  const initialDriver =
    driver?.full_name != null
      ? {
          full_name: driver.full_name,
          phone: driver.phone ?? null,
        }
      : null;
  const initialStatus = order.status as string;
  const initialHistory = data.history as HistoryEntry[];
  const createdAt = order.created_at as string;
  const subtotalSar = Number(order.subtotal_sar);
  const deliveryFeeSar = Number(order.delivery_fee_sar);
  const totalSar = Number(order.total_sar);
  const showDeliveryCharge = deliveryFeeSar > 0;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <Suspense fallback={null}>
        <OrderPlacedBanner locale={locale} />
      </Suspense>

      <CustomerOrderLiveProvider
        orderId={orderId}
        initialStatus={initialStatus}
        initialUpdatedAt={data.order.updated_at}
        initialHistory={initialHistory}
        initialDriverId={initialDriverId}
        initialDriver={initialDriver}
      >
        <Link
          href={`/${locale}/orders`}
          className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-ajeeb hover:underline"
        >
          <ChevronIcon className="h-3.5 w-3.5 rotate-180 rtl:rotate-0" />
          {ar ? "كل الطلبات" : "All orders"}
        </Link>
        <header className={`${homeCard} p-4`}>
          {storeHref ? (
            <Link
              href={storeHref}
              className={`${homeSectionTitle} flex items-center gap-2 hover:text-ajeeb`}
            >
              <StoreIcon className="h-5 w-5 shrink-0 text-ajeeb" />
              <span className="min-w-0 break-words">{storeName}</span>
            </Link>
          ) : (
            <h1 className={`${homeSectionTitle} flex items-center gap-2`}>
              <StoreIcon className="h-5 w-5 shrink-0 text-ajeeb" />
              <span className="min-w-0 break-words">{storeName}</span>
            </h1>
          )}
          <div className="mt-3">
            <CustomerOrderLiveStatus locale={locale} />
          </div>
          <p className="mt-3 text-xs font-medium text-ajeeb-muted">
            {ar ? "رقم الطلب" : "Order"} {order.order_number as string}
          </p>
          {createdAt ? (
            <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-ajeeb-muted">
              <ClockIcon className="h-3.5 w-3.5" />
              {new Date(createdAt).toLocaleString(sar, {
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </p>
          ) : null}
        </header>

        <div className={`overflow-hidden ${homeCard}`}>
          <div className="border-b border-ajeeb-border/70 bg-ajeeb-lavender/60 px-4 py-3">
            <p className="text-sm font-extrabold text-ajeeb-text">
              {ar ? "المنتجات" : "Items"}
            </p>
          </div>
          {(data.items as Array<Record<string, unknown>>).map((item, i) => (
            <div
              key={`${item.product_name as string}-${i}`}
              className={`flex items-center justify-between gap-3 px-4 py-3 ${
                i > 0 ? "border-t border-ajeeb-border/70" : ""
              }`}
            >
              <p className="min-w-0 break-words text-sm font-semibold text-ajeeb-text">
                {item.product_name as string}{" "}
                <span className="text-ajeeb-muted">× {item.quantity as number}</span>
              </p>
              <span className="shrink-0 text-sm font-bold text-ajeeb-text">
                {formatSar(Number(item.line_total_sar), sar)}
              </span>
            </div>
          ))}
        </div>

        <div className={`${homeCard} p-4`}>
          {showDeliveryCharge ? (
            <>
              <div className="flex justify-between gap-3 text-sm font-medium text-ajeeb-text">
                <span>{ar ? "المجموع الفرعي" : "Subtotal"}</span>
                <span className="tabular-nums">{formatSar(subtotalSar, sar)}</span>
              </div>
              <div className="mt-1.5 flex justify-between gap-3 text-sm font-medium text-ajeeb-text">
                <span>{ar ? "رسوم التوصيل" : "Delivery fee"}</span>
                <span className="tabular-nums">{formatSar(deliveryFeeSar, sar)}</span>
              </div>
            </>
          ) : null}
          <div
            className={`flex justify-between gap-3 text-sm font-medium text-ajeeb-text ${
              showDeliveryCharge ? "mt-3 border-t border-ajeeb-border pt-3" : ""
            }`}
          >
            <span>{ar ? "الإجمالي" : "Total"}</span>
            <span className="font-extrabold tabular-nums">
              {formatSar(totalSar, sar)}
            </span>
          </div>
          <div className="mt-1.5 flex justify-between gap-3 text-sm font-medium text-ajeeb-text">
            <span>{ar ? "الدفع" : "Payment"}</span>
            <span className="text-end">
              {formatPaymentMethod(order.payment_method as string, locale)}
            </span>
          </div>
          <p className="mt-3 flex items-start gap-2 text-sm font-medium text-ajeeb-muted">
            <PinIcon className="mt-0.5 h-4 w-4 shrink-0 text-ajeeb" />
            <span className="min-w-0 break-words">
              {order.delivery_address_text as string}
            </span>
          </p>
        </div>

        <CustomerOrderLiveDriverCard locale={locale} />

        {collaboration ? (
          <div className={`${homeCard} p-4`}>
            <OrderCollaborationLive
              locale={locale}
              orderId={orderId}
              role="customer"
              status={collaboration.status}
              customerActionRequired={collaboration.customerActionRequired}
              belowMinOrder={collaboration.belowMinOrder}
              minOrderSar={collaboration.minOrderSar}
              subtotalSar={collaboration.subtotalSar}
              items={collaboration.items}
              messages={collaboration.messages}
              pendingSubstitutions={collaboration.pendingSubstitutions}
              resolvedQtyRevisions={collaboration.resolvedQtyRevisions}
              catalog={collaboration.catalog}
              merchantId={collaboration.merchantId}
              merchantName={collaboration.merchantName || storeName}
              merchantDeliveryFeeSar={collaboration.merchantDeliveryFeeSar}
              freeDeliveryThresholdSar={collaboration.freeDeliveryThresholdSar}
              productCartMetaById={collaboration.productCartMetaById}
            />
          </div>
        ) : null}

        <div className={`${homeCard} p-4`}>
          <CustomerOrderLiveTimeline
            locale={locale}
            fallbackCreatedAt={createdAt}
            activity={(collaboration?.messages ?? []).map((message) => ({
              id: message.id,
              createdAt: message.createdAt,
              title:
                message.senderRole === "merchant"
                  ? ar
                    ? "رسالة من المتجر"
                    : "Message from the store"
                  : ar
                    ? "رد العميل"
                    : "Customer reply",
              body:
                message.kind === "text"
                  ? message.body
                  : formatCollaborationEvent(message, locale),
            }))}
          />
        </div>
      </CustomerOrderLiveProvider>
    </div>
  );
}
