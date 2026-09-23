"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { formatSar } from "@/lib/utils";
import { useCart, useCartDrawer } from "@/lib/cart/cart-provider";
import { clearActiveOrder } from "@/lib/cart/active-order";
import { useActiveOrder } from "@/lib/cart/use-active-order";
import {
  cartDeliveryFee,
  cartHasItems,
  groupBelowMin,
  groupDeliveryFee,
  groupSubtotal,
} from "@/lib/cart/helpers";
import type { CartMerchantGroup, CartState } from "@/lib/cart/types";
import { withLocationSelector } from "@/lib/location/active-delivery";
import { getSelectedAddressId } from "@/lib/selected-address";
import { applyCartToOrderAction } from "@/server/actions/order-collaboration";
import { useDeliveryLocation } from "./delivery-location-provider";
import { CartSkeleton } from "./cart-skeleton";
import { CartSummary } from "./cart-summary";
import { CustomerEmptyPanel } from "./customer-empty-panel";
import { EmptyCartState } from "./empty-cart-state";
import { CloseIcon, StoreIcon } from "@/components/ajeeb/icons";
import { homeCard } from "@/lib/home-layout";

const fineHover =
  "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-white";
const fineHoverDanger =
  "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-red-50 [@media(hover:hover)_and_(pointer:fine)]:hover:text-red-600";

export function CartGroupItems({
  locale,
  group,
  onClose,
}: {
  locale: string;
  group: CartMerchantGroup;
  onClose?: () => void;
}) {
  const ar = locale === "ar";
  const sar = ar ? "ar-SA" : "en-SA";
  const { updateQuantity, removeItem } = useCart();
  const subtotal = groupSubtotal(group);
  const fee = groupDeliveryFee(group);
  const belowMin = groupBelowMin(group);

  return (
    <div className="flex flex-col gap-2">
      <div className={`flex items-center justify-between px-4 py-3 ${homeCard}`}>
        <p className="flex min-w-0 items-center gap-2 text-sm font-extrabold text-ajeeb-text">
          <StoreIcon className="h-4 w-4 shrink-0 text-ajeeb" />
          <span className="truncate">{group.merchantName}</span>
        </p>
        <Link
          href={`/${locale}/stores/${group.merchantId}`}
          onClick={onClose}
          className="inline-flex min-h-11 items-center text-xs font-bold text-ajeeb [@media(hover:hover)_and_(pointer:fine)]:hover:underline"
        >
          {ar ? "أضف المزيد" : "Add more items"}
        </Link>
      </div>

      <div className={`overflow-hidden ${homeCard}`}>
        {group.items.map((item, i) => {
          const name = ar ? item.nameAr : item.nameEn;
          const lineTotal = item.unitPriceSar * item.quantity;
          return (
            <div
              key={item.productId}
              className={`flex flex-col gap-2 px-4 py-3 ${
                i > 0 ? "border-t border-ajeeb-border" : ""
              }`}
            >
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold leading-snug text-ajeeb-text">{name}</p>
                  <p className="mt-0.5 text-xs font-medium text-ajeeb-muted">
                    {formatSar(item.unitPriceSar, sar)} / {item.unit}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeItem(item.productId)}
                  aria-label={ar ? `حذف ${name}` : `Remove ${name}`}
                  className={`touch-manipulation flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ajeeb-muted transition-colors ${fineHoverDanger}`}
                >
                  <CloseIcon className="h-4 w-4" />
                </button>
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className="flex shrink-0 items-center gap-0.5 rounded-full border border-ajeeb bg-ajeeb-lavender px-1 py-0.5">
                  <button
                    type="button"
                    aria-label={ar ? `تقليل ${name}` : `Decrease ${name}`}
                    onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                    className={`touch-manipulation flex h-11 w-11 items-center justify-center rounded-full text-sm font-extrabold text-ajeeb transition-transform active:scale-90 ${fineHover}`}
                  >
                    −
                  </button>
                  <span
                    key={item.quantity}
                    aria-live="polite"
                    className="animate-qty-pop min-w-[28px] text-center text-sm font-extrabold tabular-nums text-ajeeb-text"
                  >
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    aria-label={ar ? `زيادة ${name}` : `Increase ${name}`}
                    onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                    className={`touch-manipulation flex h-11 w-11 items-center justify-center rounded-full text-sm font-extrabold text-ajeeb transition-transform active:scale-90 ${fineHover}`}
                  >
                    +
                  </button>
                </div>
                <div className="text-end text-sm font-extrabold tabular-nums text-ajeeb-text">
                  {formatSar(lineTotal, sar)}
                </div>
              </div>
            </div>
          );
        })}
        <div className="flex justify-between border-t border-ajeeb-border px-4 py-2 text-xs font-semibold text-ajeeb-muted">
          <span>
            {ar ? "توصيل هذا المتجر" : "This store's delivery"}
            {belowMin
              ? ar
                ? ` · أضف ${formatSar(group.minOrderSar - subtotal, sar)} للحد الأدنى للطلب`
                : ` · add ${formatSar(group.minOrderSar - subtotal, sar)} to reach minimum order`
              : ""}
          </span>
          <span className={fee === 0 ? "font-bold text-ajeeb-green" : ""}>
            {fee === 0 ? (ar ? "مجاني" : "Free") : formatSar(fee, sar)}
          </span>
        </div>
      </div>
    </div>
  );
}

function summaryProps(locale: string, cart: CartState, subtotal: number) {
  const ar = locale === "ar";
  const sar = ar ? "ar-SA" : "en-SA";
  const fee = cartDeliveryFee(cart);
  const belowGroups = cart.groups.filter(groupBelowMin);
  const belowMin = belowGroups.length > 0;
  const single = cart.groups.length === 1 ? cart.groups[0] : null;
  const belowMinMessage = belowMin
    ? belowGroups
        .map((group) =>
          ar
            ? `${group.merchantName}: الحد الأدنى للطلب ${formatSar(group.minOrderSar, sar)}`
            : `${group.merchantName}: minimum order ${formatSar(group.minOrderSar, sar)}`
        )
        .join(" · ")
    : undefined;
  const firstBelow = belowGroups[0];
  const selectedAddressId = getSelectedAddressId();
  const storeMerchantId =
    firstBelow?.merchantId ?? single?.merchantId ?? cart.groups[0]?.merchantId;
  const addMoreHref = storeMerchantId
    ? withLocationSelector(`/${locale}/stores/${storeMerchantId}`, selectedAddressId)
    : undefined;

  return {
    fee,
    total: subtotal + fee,
    belowMin,
    minOrder: single?.minOrderSar ?? firstBelow?.minOrderSar ?? 0,
    belowMinMessage,
    freeDeliveryThreshold: single?.freeDeliveryThresholdSar ?? 0,
    showFreeDeliveryHint: Boolean(single),
    deliveryNote:
      cart.groups.length > 1
        ? ar
          ? "كل متجر يوصّل طلبه بسائقه. رسوم التوصيل تُحسب لكل متجر على حدة."
          : "Each store delivers its own items with its own driver. Delivery fees are charged per store."
        : undefined,
    merchantName: firstBelow?.merchantName ?? single?.merchantName,
    addMoreHref,
  };
}

function useCartPrimaryAction(locale: string, variant: "page" | "drawer") {
  const ar = locale === "ar";
  const router = useRouter();
  const [pending, start] = useTransition();
  const [actionError, setActionError] = useState<string | null>(null);
  const { cart, clearCart } = useCart();
  const { closeCartDrawer } = useCartDrawer();
  const { hasRealLocation, openLocationModal } = useDeliveryLocation();
  const activeOrder = useActiveOrder(cart);
  const selectedAddressId = getSelectedAddressId();
  const checkoutHref = withLocationSelector(
    `/${locale}/checkout`,
    selectedAddressId
  );

  function handleCheckout() {
    if (!hasRealLocation) {
      openLocationModal();
      return;
    }
    if (variant === "drawer") closeCartDrawer();
    start(() => {
      router.push(checkoutHref);
    });
  }

  function handleUpdateOrder() {
    if (!activeOrder || !cart) return;
    setActionError(null);
    const group = cart.groups.find(
      (entry) => entry.merchantId === activeOrder.merchantId
    );
    if (!group) {
      setActionError(
        ar
          ? "تعذر العثور على منتجات هذا الطلب في السلة."
          : "Could not find this order's items in your cart."
      );
      return;
    }
    if (variant === "drawer") closeCartDrawer();
    start(async () => {
      const result = await applyCartToOrderAction(
        locale,
        activeOrder.orderId,
        group.items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
        }))
      );
      if (result.error) {
        setActionError(result.error);
        return;
      }
      clearActiveOrder();
      clearCart();
      router.push(`/${locale}/orders/${activeOrder.orderId}`);
      router.refresh();
    });
  }

  const updatingOrder = Boolean(activeOrder);
  const primaryAction = updatingOrder ? handleUpdateOrder : handleCheckout;
  const primaryLabel = pending
    ? ar
      ? "جاري التحميل…"
      : "Loading…"
    : updatingOrder
      ? ar
        ? "تحديث الطلب"
        : "Update order"
      : ar
        ? "إتمام الطلب"
        : "Proceed to checkout";

  return {
    pending,
    actionError,
    primaryAction,
    primaryLabel,
    updatingOrder,
  };
}

export function CartItemList({
  locale,
  onClose,
}: {
  locale: string;
  onClose?: () => void;
}) {
  const { cart } = useCart();
  if (!cart) return null;

  return (
    <div className="flex flex-col gap-4">
      {cart.groups.map((group) => (
        <CartGroupItems
          key={group.merchantId}
          locale={locale}
          group={group}
          onClose={onClose}
        />
      ))}
    </div>
  );
}

export function CartContents({
  locale,
  variant = "page",
  onClose,
}: {
  locale: string;
  variant?: "page" | "drawer";
  onClose?: () => void;
}) {
  const ar = locale === "ar";
  const { cart, ready, subtotal, clearCart } = useCart();
  const {
    pending: checkoutPending,
    actionError,
    primaryAction,
    primaryLabel,
    updatingOrder,
  } = useCartPrimaryAction(locale, variant);

  if (!ready) return <CartSkeleton variant={variant} />;

  if (!cartHasItems(cart) || !cart) {
    return (
      <EmptyCartState
        title={ar ? "سلتك فاضية" : "Your cart is empty"}
        description={
          ar
            ? "اختاري البقالة القريبة منك وابدأي التسوق — التوصيل يصل بسرعة"
            : "Pick a baqala near you and start shopping — delivery is quick"
        }
        desktopCard={variant === "page"}
        action={
          <Link
            href={`/${locale}/stores`}
            onClick={onClose}
            className="touch-manipulation inline-flex h-[54px] items-center justify-center rounded-2xl bg-ajeeb px-[30px] text-base font-semibold text-white shadow-[0_8px_20px_rgba(86,7,168,0.22)] transition-all [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-deep active:scale-[0.98]"
          >
            {ar ? "ابدأ التسوق" : "Start shopping"}
          </Link>
        }
      />
    );
  }

  const summaryBase = summaryProps(locale, cart, subtotal);

  const summary = (
    <>
      {updatingOrder ? (
        <p className="mb-3 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-sm font-semibold text-violet-900">
          {ar
            ? "أنت تُحدّث طلباً قائماً. لن يُنشأ طلب جديد."
            : "You are updating an existing order. A new order will not be placed."}
        </p>
      ) : null}
      {actionError ? (
        <p className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
          {actionError}
        </p>
      ) : null}
      <CartSummary
      locale={locale}
      subtotal={subtotal}
      {...summaryBase}
      onCheckout={primaryAction}
      checkoutLabel={primaryLabel}
      checkoutPending={checkoutPending}
      allowCheckoutWhenBelowMin={updatingOrder}
      variant={variant === "drawer" ? "sticky" : "inline"}
      onClose={onClose}
      showDrawerLinks={variant === "drawer"}
      merchantName={summaryBase.merchantName}
      addMoreHref={summaryBase.addMoreHref}
      onClear={
        variant === "drawer"
          ? () => {
              clearActiveOrder();
              clearCart();
              onClose?.();
            }
          : undefined
      }
    />
    </>
  );

  if (variant === "drawer") {
    return <CartItemList locale={locale} onClose={onClose} />;
  }

  return (
    <div className="flex flex-col gap-4 pb-[calc(11rem+env(safe-area-inset-bottom,0px))] md:pb-0">
      <CartItemList locale={locale} onClose={onClose} />
      <div className="max-md:fixed max-md:bottom-[calc(4.25rem+env(safe-area-inset-bottom,0px))] max-md:inset-x-0 max-md:z-30 max-md:bg-white/95 max-md:px-4 max-md:backdrop-blur-md">
        {updatingOrder ? (
          <p className="mb-2 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-sm font-semibold text-violet-900">
            {ar
              ? "أنت تُحدّث طلباً قائماً. لن يُنشأ طلب جديد."
              : "You are updating an existing order. A new order will not be placed."}
          </p>
        ) : null}
        {actionError ? (
          <p className="mb-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
            {actionError}
          </p>
        ) : null}
        <CartSummary
          locale={locale}
          subtotal={subtotal}
          {...summaryBase}
          onCheckout={primaryAction}
          checkoutLabel={primaryLabel}
          checkoutPending={checkoutPending}
          allowCheckoutWhenBelowMin={updatingOrder}
          variant="sticky"
          merchantName={summaryBase.merchantName}
          addMoreHref={summaryBase.addMoreHref}
        />
      </div>
      <div className="hidden md:block">{summary}</div>
    </div>
  );
}

/** Sticky checkout footer for the cart drawer. */
export function CartDrawerFooter({
  locale,
  onClose,
}: {
  locale: string;
  onClose?: () => void;
}) {
  const ar = locale === "ar";
  const { cart, ready, subtotal, clearCart } = useCart();
  const {
    pending: checkoutPending,
    actionError,
    primaryAction,
    primaryLabel,
    updatingOrder,
  } = useCartPrimaryAction(locale, "drawer");

  if (!ready || !cartHasItems(cart) || !cart) return null;

  const summaryBase = summaryProps(locale, cart, subtotal);

  return (
    <>
      {updatingOrder ? (
        <p className="mx-4 mb-2 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-sm font-semibold text-violet-900">
          {ar
            ? "أنت تُحدّث طلباً قائماً. لن يُنشأ طلب جديد."
            : "You are updating an existing order. A new order will not be placed."}
        </p>
      ) : null}
      {actionError ? (
        <p className="mx-4 mb-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
          {actionError}
        </p>
      ) : null}
      <CartSummary
        locale={locale}
        subtotal={subtotal}
        {...summaryBase}
        onCheckout={primaryAction}
        checkoutLabel={primaryLabel}
        checkoutPending={checkoutPending}
        allowCheckoutWhenBelowMin={updatingOrder}
        variant="sticky"
        onClose={onClose}
        showDrawerLinks
        merchantName={summaryBase.merchantName}
        addMoreHref={summaryBase.addMoreHref}
        onClear={() => {
          clearActiveOrder();
          clearCart();
          onClose?.();
        }}
      />
    </>
  );
}
