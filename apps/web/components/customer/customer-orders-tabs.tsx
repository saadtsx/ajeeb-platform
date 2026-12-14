"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatSar, cn } from "@/lib/utils";
import {
  formatCustomerOrderStatus,
  formatCustomerOrderStatusDescription,
  orderStatusBadgeClass,
} from "@/lib/orders/display";
import {
  ACTIVE_ORDER_STATUSES,
  canCustomerCancelOrder,
  isCustomerHistoryOrder,
  type OrderStatus,
} from "@/lib/orders/statuses";
import { cancelCustomerOrderAction } from "@/server/actions/orders";
import { homeCard, homeCardHover } from "@/lib/home-layout";
import { CustomerEmptyPanel } from "@/components/customer/customer-empty-panel";
import { OrdersRouteSkeleton } from "@/components/customer/route-skeletons";
import {
  ChevronIcon,
  ClockIcon,
  OrdersIcon,
  StoreIcon,
} from "@/components/ajeeb/icons";

export type CustomerOrderListItem = {
  updatedAt: string;
  id: string;
  orderNumber: string;
  status: string;
  totalSar: number;
  createdAt: string;
  storeName: string;
  merchantId: string | null;
  customerActionRequired?: boolean;
  deliveryAddress?: string | null;
};

type Tab = "current" | "history";

function renderCustomerOrderCard({
  order,
  locale,
  ar,
  sar,
  tab,
  cancellingId,
  confirmId,
  pending,
  setConfirmId,
  handleCancel,
}: {
  order: CustomerOrderListItem;
  locale: string;
  ar: boolean;
  sar: string;
  tab: Tab;
  cancellingId: string | null;
  confirmId: string | null;
  pending: boolean;
  setConfirmId: (id: string | null) => void;
  handleCancel: (orderId: string) => void;
}) {
  const canCancel = tab === "current" && canCustomerCancelOrder(order.status);
  const busy = cancellingId === order.id || pending;
  const confirming = confirmId === order.id;
  const storeHref = order.merchantId
    ? `/${locale}/stores/${order.merchantId}`
    : null;

  return (
    <article key={order.id} className={`${homeCard} ${homeCardHover} p-4`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {storeHref ? (
            <Link
              href={storeHref}
              className="flex min-w-0 items-center gap-1.5 text-[15px] font-extrabold leading-tight text-ajeeb-text hover:text-ajeeb"
            >
              <StoreIcon className="h-4 w-4 shrink-0 text-ajeeb" />
              <span className="min-w-0 break-words">{order.storeName}</span>
            </Link>
          ) : (
            <p className="flex min-w-0 items-center gap-1.5 text-[15px] font-extrabold leading-tight text-ajeeb-text">
              <StoreIcon className="h-4 w-4 shrink-0 text-ajeeb" />
              <span className="min-w-0 break-words">{order.storeName}</span>
            </p>
          )}
          {formatCustomerOrderStatusDescription(order.status, locale) && (
            <p className="mt-1 text-xs font-medium text-ajeeb-muted">
              {formatCustomerOrderStatusDescription(order.status, locale)}
            </p>
          )}
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold",
            orderStatusBadgeClass(order.status)
          )}
        >
          {formatCustomerOrderStatus(order.status, locale)}
        </span>
      </div>

      {order.customerActionRequired && tab === "current" && (
        <p className="mt-2 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-bold text-violet-800">
          {ar
            ? "المتجر يحتاج ردك — افتح الطلب لمراجعة التحديث والبدائل"
            : "The store needs your reply — open the order to review the update and suggestions"}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="font-extrabold text-ajeeb-text">
          {formatSar(order.totalSar, sar)}
        </span>
        <span className="inline-flex items-center gap-1 text-xs font-medium text-ajeeb-muted">
          <ClockIcon className="h-3.5 w-3.5 shrink-0" />
          {new Date(order.createdAt).toLocaleString(sar, {
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </span>
      </div>
      <p className="mt-1 text-[11px] font-medium text-ajeeb-muted">
        {ar ? "رقم الطلب" : "Order"} {order.orderNumber}
      </p>

      {confirming ? (
        <div className="mt-4 rounded-2xl border border-ajeeb-border/70 bg-ajeeb-lavender/50 p-3">
          <p className="text-sm font-bold text-ajeeb-text">
            {ar ? "هل تريد إلغاء هذا الطلب؟" : "Do you want to cancel this order?"}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleCancel(order.id)}
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-status-bad px-4 py-2.5 text-sm font-bold text-white hover:opacity-90 disabled:opacity-60"
            >
              {busy
                ? ar
                  ? "جاري الإلغاء…"
                  : "Cancelling…"
                : ar
                  ? "تأكيد الإلغاء"
                  : "Confirm cancel"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmId(null)}
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-ajeeb-border px-4 py-2.5 text-sm font-bold text-ajeeb-text hover:bg-white"
            >
              {ar ? "رجوع" : "Back"}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href={`/${locale}/orders/${order.id}`}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl bg-ajeeb px-4 py-2.5 text-sm font-bold text-white hover:bg-ajeeb-deep"
          >
            {ar ? "عرض التفاصيل" : "View details"}
            <ChevronIcon className="h-3.5 w-3.5 rtl:rotate-180" />
          </Link>
          {tab === "current" && (
            <button
              type="button"
              disabled={!canCancel || busy}
              onClick={() => setConfirmId(order.id)}
              title={
                canCancel
                  ? undefined
                  : ar
                    ? "لا يمكن الإلغاء بعد استلام السائق"
                    : "Cannot cancel after driver pickup"
              }
              className={cn(
                "inline-flex min-h-11 flex-1 items-center justify-center rounded-xl px-4 py-2.5 text-sm font-bold transition-colors",
                canCancel
                  ? "border border-ajeeb-border text-status-bad hover:bg-red-50"
                  : "cursor-not-allowed bg-ajeeb-lavender text-ajeeb-muted opacity-70"
              )}
            >
              {ar ? "إلغاء الطلب" : "Cancel order"}
            </button>
          )}
        </div>
      )}
    </article>
  );
}

function isValidDate(value?: string): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function startOfDay(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

function endOfDay(dateStr: string) {
  const start = startOfDay(dateStr);
  return new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate() + 1,
    0,
    0,
    0,
    0
  );
}

export function CustomerOrdersTabs({
  locale,
  orders,
  loadError = false,
  reconciling = false,
  onRetry,
  highlightOrderIds = [],
}: {
  locale: string;
  orders: CustomerOrderListItem[];
  loadError?: boolean;
  reconciling?: boolean;
  onRetry?: () => void;
  highlightOrderIds?: string[];
}) {
  const ar = locale === "ar";
  const sar = ar ? "ar-SA" : "en-SA";
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("current");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const currentOrders = useMemo(
    () =>
      orders.filter((o) =>
        ACTIVE_ORDER_STATUSES.includes(o.status as OrderStatus)
      ),
    [orders]
  );

  const historyOrders = useMemo(() => {
    let list = orders.filter((o) => isCustomerHistoryOrder(o.status));
    if (isValidDate(fromDate) || isValidDate(toDate)) {
      let from = fromDate;
      let to = toDate;
      if (isValidDate(from) && isValidDate(to) && from > to) {
        [from, to] = [to, from];
      }
      const since = isValidDate(from) ? startOfDay(from).getTime() : 0;
      const until = isValidDate(to) ? endOfDay(to).getTime() : Number.POSITIVE_INFINITY;
      list = list.filter((o) => {
        const t = new Date(o.createdAt).getTime();
        return t >= since && t < until;
      });
    }
    return list;
  }, [orders, fromDate, toDate]);

  const visible = tab === "current" ? currentOrders : historyOrders;
  const highlightSet = useMemo(
    () => new Set(highlightOrderIds.filter(Boolean)),
    [highlightOrderIds]
  );
  const checkoutGroup = useMemo(
    () => visible.filter((order) => highlightSet.has(order.id)),
    [visible, highlightSet]
  );
  const restVisible = useMemo(
    () => visible.filter((order) => !highlightSet.has(order.id)),
    [visible, highlightSet]
  );

  async function handleCancel(orderId: string) {
    setError(null);
    setCancellingId(orderId);
    const result = await cancelCustomerOrderAction(locale, orderId);
    setCancellingId(null);
    setConfirmId(null);
    if (result?.error) {
      setError(result.error);
      return;
    }
    startTransition(() => router.refresh());
  }

  const showQueryError = loadError && orders.length === 0;
  const holdEmpty = reconciling && !visible.length;

  return (
    <div className="space-y-4">
      <div className="flex gap-2 rounded-3xl border border-ajeeb-border/70 bg-white p-1">
        {(
          [
            {
              key: "current" as const,
              en: "Current orders",
              ar: "الطلبات الحالية",
              count: currentOrders.length,
            },
            {
              key: "history" as const,
              en: "Past orders",
              ar: "الطلبات السابقة",
              count: historyOrders.length,
            },
          ] as const
        ).map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                "flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl px-3 py-2.5 text-sm font-bold transition-colors",
                active
                  ? "bg-ajeeb text-white"
                  : "text-ajeeb-text hover:bg-ajeeb-lavender"
              )}
            >
              <span>{ar ? item.ar : item.en}</span>
              <span
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px]",
                  active ? "bg-white/20 text-white" : "bg-ajeeb-lavender text-ajeeb"
                )}
              >
                {item.count}
              </span>
            </button>
          );
        })}
      </div>

      {tab === "history" && (
        <div className={`${homeCard} flex flex-wrap items-end gap-3 p-4`}>
          <label className="text-xs font-bold text-ajeeb-muted">
            {ar ? "من تاريخ" : "From date"}
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="mt-1 block min-h-11 rounded-xl border border-ajeeb-border bg-white px-3 py-2 text-sm font-medium text-ajeeb-text outline-none focus:border-ajeeb"
            />
          </label>
          <label className="text-xs font-bold text-ajeeb-muted">
            {ar ? "إلى تاريخ" : "To date"}
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="mt-1 block min-h-11 rounded-xl border border-ajeeb-border bg-white px-3 py-2 text-sm font-medium text-ajeeb-text outline-none focus:border-ajeeb"
            />
          </label>
          {(fromDate || toDate) && (
            <button
              type="button"
              onClick={() => {
                setFromDate("");
                setToDate("");
              }}
              className="min-h-11 rounded-xl border border-ajeeb-border px-3 py-2 text-xs font-bold text-ajeeb hover:bg-ajeeb-lavender"
            >
              {ar ? "مسح" : "Clear"}
            </button>
          )}
        </div>
      )}

      {error && (
        <p className="rounded-2xl bg-red-50 px-3 py-2 text-xs font-semibold text-status-bad">
          {error}
        </p>
      )}

      {loadError && orders.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-red-50 px-3 py-2">
          <p className="text-xs font-semibold text-status-bad">
            {ar
              ? "تعذر تحديث قائمة الطلبات."
              : "Couldn’t refresh your orders."}
          </p>
          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="min-h-11 rounded-xl px-3 text-xs font-bold text-ajeeb hover:bg-white"
            >
              {ar ? "إعادة المحاولة" : "Try again"}
            </button>
          ) : null}
        </div>
      ) : null}

      {showQueryError ? (
        <CustomerEmptyPanel
          icon={<OrdersIcon className="h-7 w-7" />}
          title={ar ? "تعذر تحميل الطلبات" : "Couldn’t load orders"}
          description={
            ar
              ? "حدث خطأ أثناء جلب طلباتك. حاول مرة أخرى."
              : "Something went wrong while loading your orders. Please try again."
          }
          action={
            onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex min-h-11 rounded-2xl bg-ajeeb px-5 py-2.5 text-sm font-bold text-white hover:bg-ajeeb-deep"
              >
                {ar ? "إعادة المحاولة" : "Try again"}
              </button>
            ) : null
          }
        />
      ) : holdEmpty ? (
        <OrdersRouteSkeleton compact />
      ) : !visible.length ? (
        <CustomerEmptyPanel
          icon={<OrdersIcon className="h-7 w-7" />}
          title={
            tab === "current"
              ? ar
                ? "لا توجد طلبات حالية"
                : "No current orders"
              : ar
                ? "لا توجد طلبات في هذا النطاق"
                : "No orders in this range"
          }
          description={
            tab === "current"
              ? ar
                ? "تصفح البقالات القريبة واطلب من بقالة حيّك."
                : "Browse nearby stores and order from your local super market."
              : ar
                ? "جرّب نطاقاً تاريخياً آخر أو أكمل طلباً أولاً."
                : "Try another date range, or complete an order first."
          }
          action={
            tab === "current" ? (
              <Link
                href={`/${locale}/stores`}
                className="inline-flex min-h-11 rounded-2xl bg-ajeeb px-6 py-2.5 text-sm font-bold text-white hover:bg-ajeeb-deep"
              >
                {ar ? "تصفح المتاجر" : "Browse stores"}
              </Link>
            ) : null
          }
        />
      ) : (
        <div className="flex flex-col gap-3">
          {checkoutGroup.length > 0 ? (
            <section
              className="rounded-3xl border border-ajeeb/25 bg-ajeeb-lavender/50 p-3"
              aria-label={ar ? "طلبات هذا الشراء" : "Orders from this checkout"}
            >
              <p className="mb-3 px-1 text-sm font-extrabold text-ajeeb-text">
                {ar
                  ? `${checkoutGroup.length} طلبات من عملية الشراء هذه`
                  : `${checkoutGroup.length} orders from this checkout`}
              </p>
              <div className="flex flex-col gap-3">
                {checkoutGroup.map((order) =>
                  renderCustomerOrderCard({
                    order,
                    locale,
                    ar,
                    sar,
                    tab,
                    cancellingId,
                    confirmId,
                    pending,
                    setConfirmId,
                    handleCancel,
                  })
                )}
              </div>
            </section>
          ) : null}
          {(checkoutGroup.length ? restVisible : visible).map((order) =>
            renderCustomerOrderCard({
              order,
              locale,
              ar,
              sar,
              tab,
              cancellingId,
              confirmId,
              pending,
              setConfirmId,
              handleCancel,
            })
          )}
        </div>
      )}
    </div>
  );
}
