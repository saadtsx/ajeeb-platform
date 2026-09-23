"use client";

import { formatSar } from "@/lib/utils";
import { useCartData } from "@/lib/cart/cart-provider";

const fineHover =
  "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-deep";
const fineHoverOutline =
  "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-lavender";

/**
 * Explicit one-baqala switch. Does not mutate the cart until Start new order.
 */
export function MerchantSwitchPrompt({
  locale,
  newMerchantName,
  onKeep,
  onStartNew,
}: {
  locale: string;
  newMerchantName: string;
  onKeep: () => void;
  onStartNew: () => void;
}) {
  const ar = locale === "ar";
  const { cart, itemCount, subtotal } = useCartData();
  const currentName = cart?.groups[0]?.merchantName ?? "";
  const sar = ar ? "ar-SA" : "en-SA";

  return (
    <div
      role="region"
      aria-label={ar ? "تغيير البقالة" : "Switch super market"}
      className="flex flex-col gap-3 rounded-2xl border border-ajeeb/30 bg-ajeeb-lavender/80 p-4"
    >
      <p className="text-sm font-medium leading-relaxed text-ajeeb-text">
        {ar
          ? `سلتك الحالية من «${currentName}» (${itemCount} منتج، ${formatSar(subtotal, sar)}). إضافة منتج من «${newMerchantName}» تبدأ طلباً جديداً وتفرّغ السلة الحالية.`
          : `Your basket is from ${currentName} (${itemCount} ${itemCount === 1 ? "item" : "items"}, ${formatSar(subtotal, sar)}). Adding from ${newMerchantName} starts a new order and replaces this basket.`}
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={onKeep}
          className={`inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-ajeeb-border bg-white px-4 text-sm font-bold text-ajeeb-text ${fineHoverOutline}`}
        >
          {ar ? "الإبقاء على السلة الحالية" : "Keep current basket"}
        </button>
        <button
          type="button"
          onClick={onStartNew}
          className={`inline-flex min-h-11 flex-1 items-center justify-center rounded-full bg-ajeeb px-4 text-sm font-bold text-white ${fineHover}`}
        >
          {ar ? "بدء طلب جديد" : "Start new order"}
        </button>
      </div>
    </div>
  );
}
