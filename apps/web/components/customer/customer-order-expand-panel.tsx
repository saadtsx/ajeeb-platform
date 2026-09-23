"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatSar } from "@/lib/utils";
import { formatPaymentMethod } from "@/lib/orders/display";
import {
  fetchCustomerOrderExpandDetail,
  type CustomerOrderExpandDetail,
} from "@/lib/realtime/client-queries";
import { PinIcon } from "@/components/ajeeb/icons";
import { OrderCollaborationLive } from "@/components/orders/order-collaboration-live";
import { showCustomerOrderChoice, canEditOrderItems } from "@/lib/orders/collaboration";
import { getOrderCollaborationAction } from "@/server/actions/order-collaboration";
import type { OrderCollaborationSnapshot } from "@/server/queries/order-collaboration";

export function CustomerOrderExpandPanel({
  locale,
  orderId,
  open,
  customerActionRequired = false,
  merchantId = null,
  status = "",
}: {
  locale: string;
  orderId: string;
  open: boolean;
  customerActionRequired?: boolean;
  merchantId?: string | null;
  status?: string;
}) {
  const ar = locale === "ar";
  const sar = ar ? "ar-SA" : "en-SA";
  const [detail, setDetail] = useState<CustomerOrderExpandDetail | null>(null);
  const [collaboration, setCollaboration] =
    useState<OrderCollaborationSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(false);
    void Promise.all([
      fetchCustomerOrderExpandDetail(orderId),
      getOrderCollaborationAction(locale, orderId),
    ]).then(([expandDetail, collabResult]) => {
      if (cancelled) return;
      setLoading(false);
      if (!expandDetail) {
        setError(true);
        return;
      }
      setDetail(expandDetail);
      if (collabResult.data) {
        setCollaboration(collabResult.data);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, orderId, locale]);

  const showCollaboration =
    collaboration &&
    (collaboration.customerActionRequired ||
      collaboration.pendingSubstitutions.length > 0 ||
      showCustomerOrderChoice({
        role: "customer",
        editable: canEditOrderItems(collaboration.status || status),
        customerActionRequired: collaboration.customerActionRequired,
        pendingSubstitutions: collaboration.pendingSubstitutions,
        resolvedQtyRevisions: collaboration.resolvedQtyRevisions,
        messages: collaboration.messages,
        belowMinOrder: collaboration.belowMinOrder,
      }));

  return (
    <div
      className={`overflow-hidden transition-[max-height,opacity,margin] duration-300 ease-out ${
        open ? "mt-4 max-h-[80rem] opacity-100" : "mt-0 max-h-0 opacity-0"
      }`}
      aria-hidden={!open}
    >
      <div className="min-h-0 border-t border-ajeeb-border/70 pt-4">
          {loading ? (
            <div className="space-y-2" aria-busy="true">
              <div className="h-4 w-1/3 animate-pulse rounded bg-ajeeb-lavender" />
              <div className="h-10 animate-pulse rounded-xl bg-ajeeb-lavender" />
              <div className="h-10 animate-pulse rounded-xl bg-ajeeb-lavender" />
            </div>
          ) : error ? (
            <p className="text-xs font-semibold text-status-bad">
              {ar ? "تعذر تحميل تفاصيل الطلب." : "Couldn’t load order details."}
            </p>
          ) : detail ? (
            <div className="space-y-3">
              {showCollaboration ? (
                <div className="rounded-2xl border border-violet-200 bg-violet-50/40 p-3">
                  <OrderCollaborationLive
                    locale={locale}
                    orderId={orderId}
                    role="customer"
                    status={collaboration!.status || status}
                    customerActionRequired={collaboration!.customerActionRequired}
                    belowMinOrder={collaboration!.belowMinOrder}
                    minOrderSar={collaboration!.minOrderSar}
                    subtotalSar={collaboration!.subtotalSar}
                    items={collaboration!.items}
                    messages={collaboration!.messages}
                    pendingSubstitutions={collaboration!.pendingSubstitutions}
                    resolvedQtyRevisions={collaboration!.resolvedQtyRevisions}
                    catalog={collaboration!.catalog}
                    merchantId={collaboration!.merchantId || merchantId}
                    merchantName={collaboration!.merchantName}
                    merchantDeliveryFeeSar={collaboration!.merchantDeliveryFeeSar}
                    freeDeliveryThresholdSar={collaboration!.freeDeliveryThresholdSar}
                    productCartMetaById={collaboration!.productCartMetaById}
                  />
                </div>
              ) : customerActionRequired ? (
                <div className="rounded-2xl border border-violet-200 bg-violet-50 px-3 py-3 text-sm">
                  <p className="font-semibold text-violet-900">
                    {ar
                      ? "المتجر أرسل تحديثاً على هذا الطلب."
                      : "The store sent an update for this order."}
                  </p>
                  <Link
                    href={`/${locale}/orders/${orderId}`}
                    className="mt-2 inline-flex min-h-10 items-center rounded-xl bg-ajeeb px-4 py-2 text-sm font-bold text-white hover:bg-ajeeb-deep"
                  >
                    {ar ? "فتح صفحة الطلب" : "Open order page"}
                  </Link>
                </div>
              ) : null}

              <p className="text-sm font-extrabold text-ajeeb-text">
                {ar ? "المنتجات" : "Items"}
              </p>
              <div className="overflow-hidden rounded-2xl border border-ajeeb-border/70">
                {detail.items.map((item, i) => (
                  <div
                    key={`${item.productName}-${i}`}
                    className={`flex items-center justify-between gap-3 px-3 py-2.5 ${
                      i > 0 ? "border-t border-ajeeb-border/70" : ""
                    }`}
                  >
                    <p className="min-w-0 break-words text-sm font-semibold text-ajeeb-text">
                      {item.productName}{" "}
                      <span className="text-ajeeb-muted">× {item.quantity}</span>
                    </p>
                    <span className="shrink-0 text-sm font-bold tabular-nums text-ajeeb-text">
                      {formatSar(item.lineTotalSar, sar)}
                    </span>
                  </div>
                ))}
              </div>

              {detail.deliveryFeeSar > 0 ? (
                <>
                  <div className="flex justify-between gap-3 text-sm font-medium text-ajeeb-text">
                    <span>{ar ? "المجموع الفرعي" : "Subtotal"}</span>
                    <span className="tabular-nums">
                      {formatSar(detail.subtotalSar, sar)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3 text-sm font-medium text-ajeeb-text">
                    <span>{ar ? "رسوم التوصيل" : "Delivery fee"}</span>
                    <span className="tabular-nums">
                      {formatSar(detail.deliveryFeeSar, sar)}
                    </span>
                  </div>
                </>
              ) : null}

              <div className="flex justify-between gap-3 border-t border-ajeeb-border/70 pt-3 text-sm font-medium text-ajeeb-text">
                <span>{ar ? "الإجمالي" : "Total"}</span>
                <span className="font-extrabold tabular-nums">
                  {formatSar(detail.totalSar, sar)}
                </span>
              </div>
              <div className="flex justify-between gap-3 text-sm font-medium text-ajeeb-text">
                <span>{ar ? "الدفع" : "Payment"}</span>
                <span className="text-end">
                  {formatPaymentMethod(detail.paymentMethod, locale)}
                </span>
              </div>
              {detail.deliveryAddress ? (
                <p className="flex items-start gap-2 text-sm font-medium text-ajeeb-muted">
                  <PinIcon className="mt-0.5 h-4 w-4 shrink-0 text-ajeeb" />
                  <span className="min-w-0 break-words">{detail.deliveryAddress}</span>
                </p>
              ) : null}
            </div>
          ) : null}
      </div>
    </div>
  );
}
