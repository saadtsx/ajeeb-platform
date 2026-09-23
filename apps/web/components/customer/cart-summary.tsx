"use client";

import Link from "next/link";
import { formatSar } from "@/lib/utils";

const fineHover =
  "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-deep";
const fineHoverText =
  "[@media(hover:hover)_and_(pointer:fine)]:hover:text-ajeeb-deep";

export function CartSummary({
  locale,
  subtotal,
  belowMin,
  minOrder,
  belowMinMessage,
  fee,
  total,
  freeDeliveryThreshold,
  showFreeDeliveryHint = true,
  deliveryNote,
  onCheckout,
  checkoutLabel,
  checkoutPending = false,
  variant = "inline",
  onClose,
  showDrawerLinks,
  onClear,
  merchantName,
  addMoreHref,
  allowCheckoutWhenBelowMin = false,
}: {
  locale: string;
  subtotal: number;
  belowMin: boolean;
  minOrder: number;
  belowMinMessage?: string;
  fee: number;
  total: number;
  freeDeliveryThreshold: number;
  showFreeDeliveryHint?: boolean;
  deliveryNote?: string;
  onCheckout: () => void;
  checkoutLabel: string;
  checkoutPending?: boolean;
  variant?: "inline" | "sticky";
  onClose?: () => void;
  showDrawerLinks?: boolean;
  onClear?: () => void;
  merchantName?: string;
  addMoreHref?: string;
  allowCheckoutWhenBelowMin?: boolean;
}) {
  const ar = locale === "ar";
  const sar = ar ? "ar-SA" : "en-SA";
  const remaining = Math.max(0, minOrder - subtotal);

  return (
    <div
      className={
        variant === "sticky"
          ? "border-t border-ajeeb-border/70 bg-white/95 px-4 py-4 pb-safe backdrop-blur-md"
          : "rounded-2xl border border-ajeeb-border bg-white p-4"
      }
    >
      {variant === "inline" && (
        <h3 className="mb-3 text-sm font-extrabold text-ajeeb-text">
          {ar ? "ملخص الطلب" : "Order summary"}
        </h3>
      )}
      <div className="flex justify-between text-sm font-medium text-ajeeb-text">
        <span>{ar ? "المجموع الفرعي" : "Subtotal"}</span>
        <span className="tabular-nums transition-colors duration-300">{formatSar(subtotal, sar)}</span>
      </div>
      <div className="mt-1.5 flex justify-between text-sm font-medium text-ajeeb-text">
        <span>{ar ? "رسوم التوصيل" : "Delivery fee"}</span>
        <span className={`tabular-nums ${fee === 0 ? "font-bold text-ajeeb-green" : ""}`}>
          {fee === 0 ? (ar ? "مجاني" : "Free") : formatSar(fee, sar)}
        </span>
      </div>
      {showFreeDeliveryHint && freeDeliveryThreshold > 0 && fee > 0 && (
        <p className="mt-1.5 text-xs font-semibold text-ajeeb">
          {ar
            ? `أضف ${formatSar(freeDeliveryThreshold - subtotal, sar)} للتوصيل المجاني`
            : `Add ${formatSar(freeDeliveryThreshold - subtotal, sar)} more for free delivery`}
        </p>
      )}
      {deliveryNote && (
        <p className="mt-1.5 text-xs font-medium text-ajeeb-muted">{deliveryNote}</p>
      )}
      <div className="mt-3 flex justify-between border-t border-ajeeb-border pt-3 text-base font-extrabold text-ajeeb-text">
        <span>{ar ? "الإجمالي" : "Total"}</span>
        <span className="tabular-nums">{formatSar(total, sar)}</span>
      </div>
      {belowMin ? (
        <div className="mt-3 rounded-xl bg-amber-50 px-3 py-3">
          <p className="text-sm font-extrabold text-amber-800">
            {belowMinMessage ||
              (ar
                ? `أضف ${formatSar(remaining, sar)} للوصول للحد الأدنى للطلب`
                : `Add ${formatSar(remaining, sar)} more`)}
          </p>
          <p className="mt-0.5 text-xs font-medium text-amber-700">
            {ar
              ? `الحد الأدنى للطلب ${formatSar(minOrder, sar)}. المجموع الحالي ${formatSar(subtotal, sar)}.`
              : `Minimum order is ${formatSar(minOrder, sar)}. Current subtotal ${formatSar(subtotal, sar)}.`}
          </p>
        </div>
      ) : null}
      {belowMin && !allowCheckoutWhenBelowMin ? (
        addMoreHref ? (
          <Link
            href={addMoreHref}
            onClick={onClose}
            className="touch-manipulation mt-4 flex min-h-12 w-full items-center justify-center rounded-2xl bg-ajeeb px-4 py-3.5 text-center text-sm font-bold text-white shadow-[0_4px_14px_rgba(108,43,217,0.35)]"
          >
            {merchantName
              ? ar
                ? `أضف المزيد من ${merchantName}`
                : `Add more from ${merchantName}`
              : ar
                ? "أضف المزيد"
                : "Add more items"}
          </Link>
        ) : (
          <p className="mt-4 text-center text-sm font-bold text-ajeeb-muted">
            {ar ? "أضف منتجات من نفس البقالة للمتابعة" : "Add more from this super market to continue"}
          </p>
        )
      ) : (
        <button
          type="button"
          disabled={checkoutPending}
          onClick={onCheckout}
          className={`touch-manipulation mt-4 block min-h-12 w-full rounded-2xl bg-ajeeb py-3.5 text-center text-sm font-bold text-white shadow-[0_4px_14px_rgba(108,43,217,0.35)] transition-all active:scale-[0.98] disabled:opacity-70 ${fineHover}`}
        >
          {checkoutLabel}
        </button>
      )}
      <p className="mt-2 text-center text-[11px] font-medium text-ajeeb-muted">
        {ar ? "الدفع نقداً أو شبكة عند الاستلام" : "Pay cash or POS on delivery"}
      </p>
      {showDrawerLinks && (
        <div className="mt-3 flex flex-col gap-2 border-t border-ajeeb-border pt-3">
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 text-center text-sm font-bold text-ajeeb-text"
            >
              {ar ? "متابعة التسوق" : "Continue shopping"}
            </button>
          ) : null}
          <Link
            href={`/${locale}/cart`}
            onClick={onClose}
            className={`inline-flex min-h-11 items-center justify-center text-center text-sm font-bold text-ajeeb ${fineHoverText}`}
          >
            {ar ? "فتح صفحة السلة" : "Open full cart"}
          </Link>
          {onClear && (
            <button
              type="button"
              onClick={onClear}
              className="min-h-11 text-center text-xs font-bold text-red-600 [@media(hover:hover)_and_(pointer:fine)]:hover:text-red-700"
            >
              {ar ? "إفراغ السلة" : "Clear basket"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
