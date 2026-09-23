"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { readActiveOrder } from "@/lib/cart/active-order";
import { formatSar } from "@/lib/utils";
import { useCart } from "@/lib/cart/cart-provider";
import type { CartState } from "@/lib/cart/types";
import {
  cartDeliveryFee,
  cartHasItems,
  groupBelowMin,
  groupSubtotal,
} from "@/lib/cart/helpers";
import {
  clearCheckoutIdempotencyKey,
  getCheckoutIdempotencyKey,
} from "@/lib/cart/checkout-idempotency";
import {
  createCheckoutOrdersAction,
  type CheckoutGroupFailure,
  type OrderConfirmationSummary,
} from "@/server/actions/orders";
import { errorMessage } from "@/lib/errors/messages";
import { CheckoutSkeleton } from "./cart-skeleton";
import { CustomerEmptyPanel } from "./customer-empty-panel";
import { OrderConfirmationMoment } from "./order-confirmation-moment";
import {
  CashIcon,
  CartIcon,
  CheckIcon,
  ClockOutlineIcon,
  PosIcon,
} from "@/components/ajeeb/icons";
import { homeCard } from "@/lib/home-layout";

const fineHover =
  "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-deep";

function checkoutRecovery(
  code: string | null,
  locale: string,
  merchantId: string,
  existingOrderId?: string | null
): { href: string; label: string } | null {
  const ar = locale === "ar";
  const checkoutPath = `/${locale}/checkout`;
  switch (code) {
    case "idempotency_conflict":
      return {
        href: existingOrderId
          ? `/${locale}/orders/${existingOrderId}`
          : `/${locale}/orders`,
        label: ar ? "عرض الطلب السابق" : "View the order already placed",
      };
    case "minimum_order":
      return {
        href: `/${locale}/stores/${merchantId}`,
        label: ar ? "أضف منتجات من نفس البقالة" : "Add more from this super market",
      };
    case "no_address":
    case "invalid_address":
    case "outside_radius":
      return {
        href: `/${locale}/select-location?returnTo=${encodeURIComponent(checkoutPath)}`,
        label: ar ? "تغيير عنوان التوصيل" : "Change delivery address",
      };
    case "product_unavailable":
    case "insufficient_stock":
    case "cart_empty":
      return {
        href: `/${locale}/cart`,
        label: ar ? "مراجعة السلة" : "Review basket",
      };
    case "merchant_closed":
    case "merchant_unavailable":
      return {
        href: `/${locale}/stores`,
        label: ar ? "تصفح البقالات القريبة" : "Browse nearby super markets",
      };
    case "not_authenticated":
      return {
        href: `/${locale}/auth/login?returnTo=${encodeURIComponent(checkoutPath)}`,
        label: ar ? "تسجيل الدخول" : "Sign in",
      };
    default:
      return null;
  }
}

export function CheckoutForm({
  locale,
  addressId,
  addressSection,
}: {
  locale: string;
  addressId: string;
  addressSection?: ReactNode;
}) {
  const ar = locale === "ar";
  const sar = ar ? "ar-SA" : "en-SA";
  const router = useRouter();
  const { cart, ready, subtotal, clearCart, removeMerchantGroups } = useCart();
  const [note, setNote] = useState("");
  // Cosmetic only — riders accept both cash and card POS regardless of this
  // choice, and the order RPC has no payment_method column to persist it.
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "card">("cash");
  const [failures, setFailures] = useState<CheckoutGroupFailure[]>([]);
  const [placedThisAttempt, setPlacedThisAttempt] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const submittingRef = useRef(false);
  const placedOrderIdsRef = useRef<string[] | null>(null);
  const orderSummariesRef = useRef<OrderConfirmationSummary[]>([]);
  const [placedOrderIds, setPlacedOrderIds] = useState<string[] | null>(null);
  const snapshotRef = useRef<{ cart: CartState; subtotal: number } | null>(
    null
  );
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ready) return;
    const activeOrder = readActiveOrder();
    if (!activeOrder) return;
    router.replace(`/${locale}/cart`);
  }, [ready, locale, router]);

  if (cartHasItems(cart) && cart) {
    snapshotRef.current = { cart, subtotal };
  }

  const confirmedOrderIds = placedOrderIdsRef.current ?? placedOrderIds;
  const liveCart = cartHasItems(cart) ? cart : null;
  const shown = liveCart
    ? { cart: liveCart, subtotal }
    : confirmedOrderIds?.length
      ? snapshotRef.current
      : null;

  if (!ready) return <CheckoutSkeleton />;

  if (confirmedOrderIds?.length) {
    const ids = confirmedOrderIds;
    return (
      <OrderConfirmationMoment
        locale={locale}
        orderIds={ids}
        initialSummaries={orderSummariesRef.current}
        onNavigate={() => {
          if (ids.length === 1) {
            router.push(`/${locale}/orders/${ids[0]}?placed=1`);
            return;
          }
          router.push(
            `/${locale}/orders?placed=1&ids=${encodeURIComponent(ids.join(","))}`
          );
        }}
      />
    );
  }

  if (!shown) {
    return (
      <CustomerEmptyPanel
        icon={<CartIcon className="h-7 w-7" />}
        title={errorMessage("cartEmpty", locale)}
        action={
          <Link
            href={`/${locale}/stores`}
            className={`inline-flex min-h-11 items-center rounded-2xl bg-ajeeb px-5 py-2.5 text-sm font-bold text-white ${fineHover}`}
          >
            {ar ? "تصفح المتاجر" : "Browse stores"}
          </Link>
        }
      />
    );
  }

  const displayCart = shown.cart;
  const displaySubtotal = shown.subtotal;
  const fee = cartDeliveryFee(displayCart);
  const total = displaySubtotal + fee;
  const belowGroups = displayCart.groups.filter(groupBelowMin);
  const belowMin = belowGroups.length > 0;
  const multiStore = displayCart.groups.length > 1;
  const placing = loading;
  const recoveryMerchantId =
    belowGroups[0]?.merchantId ?? displayCart.groups[0]?.merchantId ?? "";

  async function handleCheckout(e?: React.FormEvent) {
    e?.preventDefault();
    if (submittingRef.current || belowMin) return;
    submittingRef.current = true;
    setLoading(true);
    setFailures([]);
    try {
      const result = await createCheckoutOrdersAction(locale, {
        addressId,
        groups: displayCart.groups.map((group) => ({
          merchantId: group.merchantId,
          merchantName: group.merchantName,
          items: group.items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
        })),
        customerNote: note,
        idempotencyKey: getCheckoutIdempotencyKey(),
      });

      if (result.placedMerchantIds?.length) {
        removeMerchantGroups(result.placedMerchantIds);
        setPlacedThisAttempt((prev) => {
          const next = new Set(prev);
          for (const id of result.orderIds ?? []) next.add(id);
          return [...next];
        });
      }

      if (result.orderIds?.length && !result.failures?.length) {
        placedOrderIdsRef.current = result.orderIds;
        orderSummariesRef.current = result.orderSummaries ?? [];
        setPlacedOrderIds(result.orderIds);
        clearCheckoutIdempotencyKey();
        clearCart();
        return;
      }

      if (result.failures?.length) {
        setFailures(result.failures);
        requestAnimationFrame(() => errorRef.current?.focus());
        return;
      }

      if (result.error) {
        setFailures([{ merchantId: "", merchantName: "", error: result.error }]);
        requestAnimationFrame(() => errorRef.current?.focus());
        return;
      }

      setFailures([
        { merchantId: "", merchantName: "", error: errorMessage("orderFailed", locale) },
      ]);
      requestAnimationFrame(() => errorRef.current?.focus());
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      const friendlyMessage = /failed to fetch/i.test(message)
        ? ar
          ? "تعذر الاتصال بالخادم. تأكد من اتصالك بالإنترنت ثم أعد تشغيل التطبيق إذا استمرت المشكلة."
          : "Could not reach the server. Check your connection, then restart the dev server if this keeps happening."
        : message && !/digest|server action/i.test(message)
          ? message
          : errorMessage("orderFailed", locale);
      setFailures([{ merchantId: "", merchantName: "", error: friendlyMessage }]);
      requestAnimationFrame(() => errorRef.current?.focus());
    } finally {
      setLoading(false);
      if (!placedOrderIdsRef.current) {
        submittingRef.current = false;
      }
    }
  }

  const partialPlacedCount = placedThisAttempt.length;

  return (
    <form
      onSubmit={handleCheckout}
      className="grid grid-cols-1 gap-4 pb-[calc(10rem+env(safe-area-inset-bottom,0px))] md:grid-cols-[1fr_340px] md:items-start md:gap-6 md:pb-0"
      aria-busy={placing}
    >
      <div className="flex flex-col gap-4">
        {addressSection}

        <div>
          <p className="mb-2 text-xs font-extrabold uppercase tracking-wide text-ajeeb-muted">
            {ar ? "٢ · وقت التوصيل" : "2 · Delivery time"}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div
              className="rounded-2xl border-2 border-ajeeb bg-ajeeb-lavender/40 p-3.5"
              aria-current="true"
            >
              <p className="flex items-center gap-1.5 text-sm font-extrabold text-ajeeb-text">
                <ClockOutlineIcon className="h-4 w-4 shrink-0 text-ajeeb" />
                {ar ? "الآن" : "Now"}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-ajeeb">
                {ar ? "١٥–٢٥ دقيقة" : "15–25 min"}
              </p>
            </div>
            <div
              className="cursor-not-allowed rounded-2xl border border-ajeeb-border bg-gray-50 p-3.5 opacity-60"
              aria-disabled="true"
              title={ar ? "قريباً" : "Coming soon"}
            >
              <p className="text-sm font-extrabold text-ajeeb-muted">
                {ar ? "لاحقاً" : "Later"}
              </p>
              <p className="mt-0.5 text-xs font-medium text-ajeeb-muted">
                {ar ? "اختر وقتاً — قريباً" : "Pick a time — soon"}
              </p>
            </div>
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-extrabold uppercase tracking-wide text-ajeeb-muted">
            {ar ? "٣ · طريقة الدفع" : "3 · Payment method"}
          </p>
          <div className="flex flex-col gap-2.5">
            {(
              [
                {
                  id: "cash" as const,
                  Icon: CartIcon,
                  title: ar ? "الدفع عند الاستلام" : "Cash on delivery",
                  subtitle: ar ? "ادفع للسائق عند الباب" : "Pay the rider at your door",
                },
                {
                  id: "card" as const,
                  Icon: PosIcon,
                  title: ar ? "شبكة عند الاستلام" : "Card (POS) on delivery",
                  subtitle: ar ? "مدى أو بطاقة عبر جهاز السائق" : "mada or card on the rider POS",
                },
              ]
            ).map(({ id, Icon, title, subtitle }) => {
              const selected = paymentMethod === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPaymentMethod(id)}
                  aria-pressed={selected}
                  className={`flex items-center gap-3 rounded-2xl border-2 p-3.5 text-start transition-colors ${
                    selected
                      ? "border-ajeeb bg-ajeeb-lavender/40"
                      : "border-ajeeb-border bg-white [@media(hover:hover)_and_(pointer:fine)]:hover:border-ajeeb/40"
                  }`}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white ring-1 ring-ajeeb-border/60">
                    <Icon className="h-5 w-5 text-ajeeb" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-extrabold text-ajeeb-text">{title}</span>
                    <span className="block text-xs font-medium text-ajeeb-muted">{subtitle}</span>
                  </span>
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                      selected ? "border-ajeeb bg-ajeeb" : "border-ajeeb-border bg-white"
                    }`}
                    aria-hidden
                  >
                    {selected && <CheckIcon className="h-3 w-3 text-white" />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className={`${homeCard} p-4`}>
          <label className="mb-2 block text-xs font-extrabold text-ajeeb-text">
            {ar ? "ملاحظة للمتاجر (اختياري)" : "Note for the stores (optional)"}
          </label>
          <textarea
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            disabled={placing}
            placeholder={ar ? "مثال: بدون أكياس بلاستيك" : "e.g. No plastic bags"}
            className="w-full resize-y rounded-xl border border-ajeeb-border bg-white px-4 py-3 text-sm font-medium text-ajeeb-text outline-none transition-colors placeholder:text-ajeeb-muted focus:border-ajeeb disabled:opacity-60"
          />
        </div>

        {multiStore && (
          <div className={`${homeCard} bg-ajeeb-lavender p-4 text-xs font-medium leading-relaxed text-ajeeb-text`}>
            <p className="flex items-center gap-2 font-extrabold">
              <CashIcon className="h-4 w-4 shrink-0 text-ajeeb" />
              {ar ? "كل متجر يوصّل بشكل مستقل" : "Each store delivers separately"}
            </p>
            <p className="mt-1 text-ajeeb-muted">
              {ar
                ? "كل متجر يستلم طلباً مستقلاً ويعين سائقه. عجيب لا يحصّل الدفع، والفاتورة الرسمية تصدر من نظام نقاط البيع الخاص بالمتجر."
                : "Each store receives its own order and assigns its own driver. Ajeeb does not collect payment — the official invoice is issued by the store's own POS system."}
            </p>
          </div>
        )}
      </div>

      <div className={`${homeCard} p-4 md:sticky md:top-24 max-md:fixed max-md:inset-x-0 max-md:bottom-[calc(4.25rem+env(safe-area-inset-bottom,0px))] max-md:z-40 max-md:rounded-none max-md:border-x-0 max-md:border-b-0 max-md:pb-safe max-md:shadow-[0_-8px_24px_rgba(45,17,84,0.08)]`}>
        <div className="flex flex-col gap-1.5 border-b border-ajeeb-border pb-3">
          {displayCart.groups.map((group) => (
            <div
              key={group.merchantId}
              className="flex justify-between text-sm font-medium text-ajeeb"
            >
              <span className="min-w-0 truncate">{group.merchantName}</span>
              <span className="shrink-0 tabular-nums">{formatSar(groupSubtotal(group), sar)}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 flex justify-between text-sm font-medium text-ajeeb-text">
          <span>{ar ? "المجموع الفرعي" : "Subtotal"}</span>
          <span className="tabular-nums">{formatSar(displaySubtotal, sar)}</span>
        </div>
        <div className="mt-1.5 flex justify-between text-sm font-medium text-ajeeb-text">
          <span>
            {ar
              ? multiStore
                ? "رسوم لكل متجر"
                : "رسوم التوصيل"
              : multiStore
                ? "Per-store fees"
                : "Delivery fee"}
          </span>
          <span className={fee === 0 ? "font-bold text-ajeeb-green" : "tabular-nums"}>
            {fee === 0 ? (ar ? "مجاني" : "Free") : formatSar(fee, sar)}
          </span>
        </div>
        <div className="mt-3 flex justify-between border-t border-ajeeb-border pt-3 text-base font-extrabold text-ajeeb-text">
          <span>{ar ? "الإجمالي" : "Total"}</span>
          <span className="tabular-nums">{formatSar(total, sar)}</span>
        </div>
        <p className="mt-1.5 text-[11px] font-medium leading-snug text-ajeeb-muted">
          {ar
            ? "هذا إجمالي توضيحي. الأسعار والرسوم تُؤكَّد عند إنشاء الطلب."
            : "Preview total. Prices and fees are confirmed when the order is created."}
        </p>

        {partialPlacedCount > 0 ? (
          <div className="mt-3 rounded-lg bg-ajeeb-lavender px-3 py-2">
            <p className="text-xs font-semibold text-ajeeb-text">
              {ar
                ? `تم إنشاء ${partialPlacedCount} طلب. أكمل المتاجر المتبقية.`
                : `${partialPlacedCount} ${partialPlacedCount === 1 ? "order was" : "orders were"} placed. Complete the remaining store${displayCart.groups.length === 1 ? "" : "s"}.`}
            </p>
            <Link
              href={`/${locale}/orders?placed=1&ids=${encodeURIComponent(placedThisAttempt.join(","))}`}
              className="mt-1 inline-flex min-h-11 items-center text-xs font-bold text-ajeeb"
            >
              {ar ? "عرض الطلبات التي تم إنشاؤها" : "View placed orders"}
            </Link>
          </div>
        ) : null}

        {failures.length > 0 ? (
          <div
            ref={errorRef}
            tabIndex={-1}
            className="mt-3 flex flex-col gap-2 outline-none"
          >
            {failures.map((failure, i) => {
              const recovery = checkoutRecovery(
                failure.code ?? null,
                locale,
                failure.merchantId || recoveryMerchantId
              );
              return (
                <div
                  key={`${failure.merchantId}-${i}`}
                  role="alert"
                  className="rounded-lg bg-red-50 px-3 py-2"
                >
                  <p className="text-xs font-semibold text-red-700">
                    {failure.merchantName
                      ? `${failure.merchantName}: ${failure.error}`
                      : failure.error}
                  </p>
                  {recovery ? (
                    <Link
                      href={recovery.href}
                      className="mt-2 inline-flex min-h-11 items-center text-xs font-bold text-ajeeb"
                    >
                      {recovery.label}
                    </Link>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}

        {belowMin ? (
          <>
            <div className="mt-3 rounded-xl bg-amber-50 px-3 py-3">
              <p className="text-sm font-extrabold text-amber-800">
                {belowGroups
                  .map((group) =>
                    ar
                      ? `${group.merchantName}: أضف ${formatSar(Math.max(0, group.minOrderSar - groupSubtotal(group)), sar)} للحد الأدنى`
                      : `${group.merchantName}: add ${formatSar(Math.max(0, group.minOrderSar - groupSubtotal(group)), sar)} more`
                  )
                  .join(" · ")}
              </p>
            </div>
            <Link
              href={`/${locale}/stores/${recoveryMerchantId}`}
              className={`touch-manipulation mt-4 flex min-h-12 w-full items-center justify-center rounded-2xl bg-ajeeb px-4 py-3.5 text-center text-sm font-bold text-white ${fineHover}`}
            >
              {ar
                ? `أضف المزيد من ${belowGroups[0]?.merchantName ?? ""}`
                : `Add more from ${belowGroups[0]?.merchantName ?? ""}`}
            </Link>
          </>
        ) : (
          <button
            type="submit"
            disabled={placing}
            aria-busy={placing}
            className={`touch-manipulation mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-ajeeb py-3.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100 ${fineHover}`}
          >
            {placing && (
              <span
                className="inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-white/30 border-t-white"
                aria-hidden
              />
            )}
            {placing
              ? ar
                ? "جاري إنشاء الطلب…"
                : "Placing order…"
              : multiStore
                ? ar
                  ? `تأكيد ${displayCart.groups.length} طلبات · ${formatSar(total, sar)}`
                  : `Place ${displayCart.groups.length} orders · ${formatSar(total, sar)}`
                : ar
                  ? `إرسال الطلب · ${formatSar(total, sar)}`
                  : `Place order · ${formatSar(total, sar)}`}
          </button>
        )}
        <p className="mt-2 text-center text-[11px] font-medium text-ajeeb-muted">
          {ar ? "الدفع نقداً أو شبكة عند الاستلام" : "Pay cash or POS on delivery"}
        </p>
      </div>
    </form>
  );
}
