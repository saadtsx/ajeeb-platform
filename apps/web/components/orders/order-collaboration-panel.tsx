"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ErrorBanner } from "@/components/shared/error-banner";
import { SuccessBanner } from "@/components/shared/success-banner";
import { cn, formatSar, formatMinimumOrder } from "@/lib/utils";
import {
  canEditOrderItems,
  canMerchantPickItems,
  formatCollaborationEvent,
  formatCustomerStoreUpdatePrompt,
  getCustomerRemovedCartEntries,
  hasOrphanPartialPicks,
  isFullQtyReadyForDelivery,
  needsCustomerQtyApproval,
  getMerchantStagedSubstitutions,
  getPendingSubForItem,
  getResolvedRevisionForItem,
  isMerchantPickItem,
  isMerchantShippingCartItem,
  remainingPickQty,
  showCustomerOrderChoice,
  type CollaborationCatalogProduct,
  type OrderCollaborationItem,
  type OrderMessage,
  type PendingSubstitution,
  type ResolvedQtyRevision,
} from "@/lib/orders/collaboration";
import type { OrderProductCartMeta } from "@/lib/cart/order-sync";
import { CustomerOrderChoiceBanner } from "@/components/orders/customer-order-choice-banner";
import {
  markItemOutOfStockAction,
  pickOrderItemAction,
  proposeOrderSubstitutionAction,
  respondToQtyRevisionAction,
  sendOrderChatMessageAction,
  submitMerchantPickUpdatesAction,
} from "@/server/actions/order-collaboration";

function senderLabel(
  role: "customer" | "merchant",
  viewer: "customer" | "merchant",
  ar: boolean
) {
  if (role === viewer) return ar ? "أنت" : "You";
  if (role === "merchant") return ar ? "المتجر" : "Store";
  return ar ? "العميل" : "Customer";
}

export function OrderCollaborationPanel({
  locale,
  orderId,
  role,
  status,
  customerActionRequired,
  belowMinOrder,
  minOrderSar,
  subtotalSar,
  items,
  messages,
  pendingSubstitutions,
  draftSubstitutions = [],
  resolvedQtyRevisions = [],
  catalog: _catalog,
  merchantId,
  merchantName,
  merchantDeliveryFeeSar = 0,
  freeDeliveryThresholdSar = 0,
  productCartMetaById = {},
}: {
  locale: string;
  orderId: string;
  role: "customer" | "merchant";
  status: string;
  customerActionRequired: boolean;
  belowMinOrder: boolean;
  minOrderSar: number;
  subtotalSar: number;
  items: OrderCollaborationItem[];
  messages: OrderMessage[];
  pendingSubstitutions: PendingSubstitution[];
  draftSubstitutions?: PendingSubstitution[];
  resolvedQtyRevisions?: ResolvedQtyRevision[];
  catalog: CollaborationCatalogProduct[];
  merchantId?: string | null;
  merchantName?: string;
  merchantDeliveryFeeSar?: number;
  freeDeliveryThresholdSar?: number;
  productCartMetaById?: Record<string, OrderProductCartMeta>;
}) {
  const ar = locale === "ar";
  const sar = ar ? "ar-SA" : "en-SA";
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [chat, setChat] = useState("");
  const [pickingItemId, setPickingItemId] = useState<string | null>(null);
  const [addAllQtyByItem, setAddAllQtyByItem] = useState<Record<string, string>>(
    {}
  );
  const [addAllEditorId, setAddAllEditorId] = useState<string | null>(null);
  const [merchantTab, setMerchantTab] = useState<"pick" | "cart">("pick");

  const editable = canEditOrderItems(status);
  const canPick = canMerchantPickItems(status);
  const stagedSubstitutions = getMerchantStagedSubstitutions(
    draftSubstitutions,
    pendingSubstitutions
  );
  const pickItems = items.filter((item) =>
    isMerchantPickItem(item, stagedSubstitutions)
  );
  const cartItems = items.filter((item) =>
    isMerchantShippingCartItem(item, stagedSubstitutions)
  );
  const customerRemovedEntries = getCustomerRemovedCartEntries(
    items,
    resolvedQtyRevisions
  );
  const shippingCartCount = cartItems.length + customerRemovedEntries.length;
  const orphanPartialPicks = hasOrphanPartialPicks(items, stagedSubstitutions);
  const merchantNeedsCustomerNotify =
    orphanPartialPicks ||
    (draftSubstitutions.length > 0 && pendingSubstitutions.length === 0);
  const merchantAwaitingCustomer =
    role === "merchant" &&
    canPick &&
    pickItems.length === 0 &&
    pendingSubstitutions.length > 0;
  const customerOrderChoice = showCustomerOrderChoice({
    role,
    editable,
    customerActionRequired,
    pendingSubstitutions,
    resolvedQtyRevisions,
    messages,
    belowMinOrder,
  });
  const storeHref =
    merchantId != null && merchantId !== ""
      ? `/${locale}/stores/${merchantId}`
      : null;

  useEffect(() => {
    if (canPick && role === "merchant" && pickItems.length > 0) {
      setMerchantTab("pick");
    }
  }, [canPick, role, pickItems.length]);

  function run(action: () => Promise<{ error?: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.error) {
        setError(result.error);
        return;
      }
      setChat("");
      router.refresh();
    });
  }

  async function pickIntoCart(itemId: string, qty: number) {
    setError(null);
    setPickingItemId(itemId);
    const result = await pickOrderItemAction(locale, orderId, itemId, qty);
    setPickingItemId(null);
    if (result.error) {
      setError(result.error);
      return;
    }
    setAddAllEditorId(null);
    router.refresh();
  }

  function saveAddAllQty(item: OrderCollaborationItem) {
    const remaining = remainingPickQty(item);
    const entered = Number(addAllQtyByItem[item.id]);
    if (
      !Number.isInteger(entered) ||
      entered < 1 ||
      entered > remaining
    ) {
      setError(
        ar
          ? `أدخل الكمية المتبقية المتوفرة بين 1 و ${remaining}.`
          : `Enter how many of the remaining ${remaining} you can deliver (1–${remaining}).`
      );
      return;
    }
    const totalDeliverable = item.pickedQty + entered;
    if (entered < remaining) {
      setError(null);
      startTransition(async () => {
        const result = await proposeOrderSubstitutionAction(
          locale,
          orderId,
          item.id,
          [],
          totalDeliverable,
          undefined,
          { deferCustomerNotify: true }
        );
        if (result.error) {
          setError(result.error);
          return;
        }
        setAddAllEditorId(null);
        router.refresh();
      });
      return;
    }
    void pickIntoCart(item.id, totalDeliverable);
  }

  function onAddAllClick(item: OrderCollaborationItem) {
    setError(null);
    setAddAllEditorId(item.id);
    const remaining = remainingPickQty(item);
    setAddAllQtyByItem((prev) => ({
      ...prev,
      [item.id]: prev[item.id] ?? String(remaining),
    }));
  }

  return (
    <div className="space-y-4">
      {customerActionRequired &&
        role === "customer" &&
        pendingSubstitutions.length > 0 && (
        <p className="rounded-panel border border-violet-200 bg-violet-50 px-3 py-2 text-sm font-semibold text-violet-800">
          {ar
            ? "المتجر يحتاج ردك: أكّد الكمية المعدّلة أو أزل المنتج من السلة."
            : "The store needs your reply: confirm the revised quantity or remove the item from cart."}
        </p>
      )}
      {customerOrderChoice && role === "customer" ? (
        <CustomerOrderChoiceBanner
          locale={locale}
          orderId={orderId}
          belowMinOrder={belowMinOrder}
          minOrderSar={minOrderSar}
          subtotalSar={subtotalSar}
          items={items}
          resolvedQtyRevisions={resolvedQtyRevisions}
          productCartMetaById={productCartMetaById}
          merchantId={merchantId}
          merchantName={merchantName}
          merchantDeliveryFeeSar={merchantDeliveryFeeSar}
          freeDeliveryThresholdSar={freeDeliveryThresholdSar}
          storeHref={storeHref}
          pending={pending}
          onConfirm={run}
        />
      ) : null}
      {merchantAwaitingCustomer && (
        <p className="rounded-panel border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-800">
          {ar
            ? "تم إبلاغ العميل بكل التحديثات. بانتظار رد العميل على الكميات المعدّلة."
            : "The customer was notified of all updates. Waiting for the customer to reply on the revised quantities."}
        </p>
      )}
      {belowMinOrder && (
        <p className="rounded-panel border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-status-bad">
          {ar
            ? `الإجمالي الحالي ${formatSar(subtotalSar, sar)} أقل من ${formatMinimumOrder(minOrderSar, sar)}. أضف منتجات للمتابعة.`
            : `Current subtotal ${formatSar(subtotalSar, sar)} is below ${formatMinimumOrder(minOrderSar, sar)}. Add products to continue.`}
        </p>
      )}

      {pendingSubstitutions.length > 0 && role === "customer" && (
        <div className="space-y-3">
          <p className="text-sm font-extrabold text-ajeeb-text">
            {ar ? "تحديث من المتجر" : "Update from the store"}
          </p>
          {pendingSubstitutions.map((sub) => (
            <div
              key={sub.id}
              className="rounded-panel border border-ajeeb-border bg-white p-3 text-sm"
            >
              <p className="font-semibold text-ajeeb-text">
                {formatCustomerStoreUpdatePrompt(sub, locale)}
              </p>
              {role === "customer" && editable && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {sub.remainingQty > 0 ? (
                    <Button
                      size="sm"
                      disabled={pending}
                      onClick={() =>
                        run(() =>
                          respondToQtyRevisionAction(
                            locale,
                            orderId,
                            sub.id,
                            "yes"
                          )
                        )
                      }
                    >
                      {ar ? "نعم" : "Yes"}
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={pending}
                    onClick={() =>
                      run(() =>
                        respondToQtyRevisionAction(
                          locale,
                          orderId,
                          sub.id,
                          "remove"
                        )
                      )
                    }
                  >
                    {ar ? "إزالة هذا المنتج من السلة" : "Remove this item from cart"}
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {editable && role === "merchant" && !canPick && (
        <p className="rounded-panel border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-900">
          {ar
            ? "بعد قبول الطلب، اضغط «قيد التحضير» لبدء تجهيز المنتجات واحداً واحداً والتحقق من المتوفر في المتجر."
            : "After accepting the order, tap Preparing to pick items one by one and check what is in stock."}
        </p>
      )}

      {canPick && role === "merchant" && (
        <div className="space-y-3">
          <div className="flex gap-2 rounded-3xl border border-ajeeb-border/70 bg-white p-1">
            {(
              [
                {
                  key: "pick" as const,
                  en: "Pick items",
                  ar: "تجهيز المنتجات",
                  count: pickItems.length,
                },
                {
                  key: "cart" as const,
                  en: "Shipping cart",
                  ar: "سلة التوصيل",
                  count: shippingCartCount,
                },
              ] as const
            ).map((tabItem) => {
              const active = merchantTab === tabItem.key;
              return (
                <button
                  key={tabItem.key}
                  type="button"
                  disabled={
                    tabItem.key === "cart" && pickItems.length > 0
                  }
                  onClick={() => {
                    if (tabItem.key === "cart" && pickItems.length > 0) return;
                    setMerchantTab(tabItem.key);
                  }}
                  className={cn(
                    "flex min-h-11 flex-1 items-center justify-center gap-2 rounded-2xl px-3 py-2.5 text-sm font-bold transition-colors",
                    active
                      ? "bg-ajeeb text-white"
                      : "text-ajeeb-text hover:bg-ajeeb-lavender",
                    tabItem.key === "cart" &&
                      pickItems.length > 0 &&
                      "cursor-not-allowed opacity-50"
                  )}
                >
                  <span>{ar ? tabItem.ar : tabItem.en}</span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px]",
                      active
                        ? "bg-white/20 text-white"
                        : "bg-ajeeb-lavender text-ajeeb"
                    )}
                  >
                    {tabItem.count}
                  </span>
                </button>
              );
            })}
          </div>

          {merchantTab === "pick" && (
            <>
              <p className="text-xs font-medium text-ajeeb-muted">
                {ar
                  ? "أضف كل منتج إلى سلة التوصيل حسب المتوفر. ما تضيفه ينتقل إلى سلة التوصيل ويختفي من هنا."
                  : "Add products to the shipping cart based on stock. Whatever you add moves to Shipping cart and leaves this list."}
              </p>
              {pickItems.length === 0 ? (
                <p className="rounded-panel border border-ajeeb-border/70 bg-ajeeb-lavender/30 px-3 py-4 text-sm font-semibold text-ajeeb-text">
                  {merchantNeedsCustomerNotify
                    ? ar
                      ? "تم تجهيز كل المنتجات. اضغط «إبلاغ العميل الآن» لإرسال التحديثات."
                      : "All products picked. Tap Notify customer now to send the updates."
                    : merchantAwaitingCustomer
                      ? ar
                        ? "تم تجهيز كل المنتجات وإبلاغ العميل."
                        : "All products picked and the customer was notified."
                      : ar
                        ? "لا يوجد منتجات للتجهيز. راجع سلة التوصيل."
                        : "Nothing left to pick. Check the shipping cart."}
                </p>
              ) : null}
              {pickItems.length === 0 && merchantNeedsCustomerNotify ? (
                <Button
                  size="sm"
                  disabled={pending}
                  onClick={() =>
                    run(() => submitMerchantPickUpdatesAction(locale, orderId))
                  }
                >
                  {ar ? "إبلاغ العميل الآن" : "Notify customer now"}
                </Button>
              ) : null}
            </>
          )}

          {merchantTab === "cart" && (
            <>
              <p className="text-xs font-medium text-ajeeb-muted">
                {ar
                  ? "المنتجات المجهّزة للتوصيل. إذا كان منتج غير متوفر يظهر هنا ويُبلّغ العميل."
                  : "Products staged for delivery. Unavailable items appear here and the customer is notified."}
              </p>
              {shippingCartCount === 0 ? (
                <p className="rounded-panel border border-ajeeb-border/70 bg-ajeeb-lavender/30 px-3 py-4 text-sm font-semibold text-ajeeb-text">
                  {ar
                    ? "سلة التوصيل فارغة. أضف منتجات من تبويب تجهيز المنتجات."
                    : "Shipping cart is empty. Add products from Pick items."}
                </p>
              ) : null}
            </>
          )}

          {merchantTab === "cart" &&
            cartItems.map((item) => {
              const draftSub = getPendingSubForItem(item.id, draftSubstitutions);
              const pendingSub = getPendingSubForItem(
                item.id,
                pendingSubstitutions
              );
              const resolved = getResolvedRevisionForItem(
                item.id,
                resolvedQtyRevisions
              );
              const stagedSub = draftSub ?? pendingSub;
              const outOfStock = stagedSub != null && stagedSub.remainingQty === 0;
              const awaitingCustomer = pendingSub != null && !outOfStock;
              const stagedOnly = draftSub != null && pendingSub == null;
              const customerAccepted =
                resolved?.customerResponse === "accepted_revised_qty";
              const awaitingApproval = needsCustomerQtyApproval(
                item,
                draftSubstitutions,
                pendingSubstitutions,
                resolvedQtyRevisions
              );
              const readyForDelivery = isFullQtyReadyForDelivery(
                item,
                draftSubstitutions,
                pendingSubstitutions,
                resolvedQtyRevisions
              );
              const cartQty = outOfStock
                ? 0
                : item.merchantSuggested
                  ? item.quantity
                  : customerAccepted
                    ? item.quantity
                    : pendingSub && !outOfStock
                      ? pendingSub.remainingQty
                      : item.pickedQty;
              return (
                <div
                  key={`cart-${item.id}`}
                  className={cn(
                    "rounded-panel border px-3 py-3",
                    customerAccepted
                      ? "border-green-200 bg-green-50/40"
                      : "border-ajeeb-border/70"
                  )}
                >
                  <div className="flex items-start justify-between gap-2 text-sm">
                    <div>
                      <p className="font-semibold">{item.productName}</p>
                      <p className="text-xs font-medium text-ajeeb-muted">
                        {outOfStock
                          ? ar
                            ? `غير متوفر · طُلب ${item.quantity}`
                            : `Out of stock · ordered ${item.quantity}`
                          : item.merchantSuggested
                            ? ar
                              ? `اقتراحك · وافق العميل على ${item.quantity}`
                              : `Your suggestion · customer approved × ${item.quantity}`
                            : awaitingApproval && pendingSub && !outOfStock
                              ? ar
                                ? `بانتظار موافقة العميل · ${pendingSub.remainingQty} من ${item.quantity}`
                                : `Awaiting customer approval · ${pendingSub.remainingQty} of ${item.quantity}`
                              : readyForDelivery
                                ? ar
                                  ? `جاهز للتوصيل · ${cartQty}`
                                  : `Ready for delivery · × ${cartQty}`
                                : ar
                                  ? `بانتظار موافقة العميل · ${cartQty} من ${item.quantity}`
                                  : `Awaiting customer approval · ${cartQty} of ${item.quantity}`}
                      </p>
                    </div>
                    <span className="shrink-0 font-bold">
                      {outOfStock
                        ? "—"
                        : formatSar(item.unitPriceSar * cartQty, sar)}
                    </span>
                  </div>
                  {outOfStock ? (
                    <p className="mt-2 rounded-panel border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-status-bad">
                      {stagedOnly
                        ? ar
                          ? "غير متوفر — سُبلّغ العميل بعد الانتهاء"
                          : "Out of stock — customer will be notified when you finish"
                        : ar
                          ? "غير متوفر — بانتظار رد العميل"
                          : "Out of stock — waiting for customer reply"}
                    </p>
                  ) : stagedOnly ? (
                    <p className="mt-2 rounded-panel border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-900">
                      {ar
                        ? "محفوظ — سُبلّغ العميل بعد الانتهاء من كل المنتجات"
                        : "Saved — customer will be notified after all products are picked"}
                    </p>
                  ) : awaitingCustomer ? (
                    <p className="mt-2 rounded-panel border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                      {outOfStock
                        ? ar
                          ? "غير متوفر — بانتظار أن يزيل العميل المنتج من السلة"
                          : "Out of stock — waiting for customer to remove from cart"
                        : ar
                          ? "تم إرسال التحديث — بانتظار موافقة العميل على الكمية المعدّلة"
                          : "Update sent — waiting for customer to approve the revised qty"}
                    </p>
                  ) : customerAccepted ? (
                    <SuccessBanner
                      className="mt-2 px-3 py-2"
                      message={
                        resolved && resolved.remainingQty < resolved.originalQty
                          ? ar
                            ? `وافق العميل على الكمية المعدّلة (${resolved.remainingQty} من ${resolved.originalQty})`
                            : `Customer is ok with the revised qty (${resolved.remainingQty} of ${resolved.originalQty})`
                          : ar
                            ? "وافق العميل على الكمية المعدّلة"
                            : "Customer is ok with the revised qty"
                      }
                    />
                  ) : readyForDelivery ? (
                    <SuccessBanner
                      className="mt-2 px-3 py-2"
                      message={
                        item.merchantSuggested
                          ? ar
                            ? "وافق العميل على اقتراحك"
                            : "Customer approved your suggestion"
                          : ar
                            ? "في سلة التوصيل — الكمية كاملة"
                            : "In shipping cart — full quantity"
                      }
                    />
                  ) : (
                    <p className="mt-2 rounded-panel border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                      {ar
                        ? "بانتظار موافقة العميل على هذا المنتج"
                        : "Waiting for customer approval on this item"}
                    </p>
                  )}
                </div>
              );
            })}

          {merchantTab === "cart" &&
            customerRemovedEntries.map((removed) => (
              <div
                key={`removed-${removed.id}`}
                className="rounded-panel border border-red-200 bg-red-50 px-3 py-3"
              >
                <div className="flex items-start justify-between gap-2 text-sm">
                  <div>
                    <p className="font-semibold text-status-bad line-through">
                      {removed.originalName}
                    </p>
                    <p className="text-xs font-medium text-status-bad/80">
                      {ar
                        ? `طُلب ${removed.originalQty} · أزاله العميل`
                        : `Ordered ${removed.originalQty} · removed by customer`}
                    </p>
                  </div>
                  <span className="shrink-0 font-bold text-status-bad">—</span>
                </div>
                <p className="mt-2 rounded-panel border border-red-300 bg-red-100 px-3 py-2 text-xs font-semibold text-status-bad">
                  {ar
                    ? "أزال العميل هذا المنتج من السلة"
                    : "Customer has removed this item from the cart"}
                </p>
              </div>
            ))}

          {merchantTab === "pick" &&
            pickItems.map((item) => {
            const remaining = remainingPickQty(item);
            const pickLocked = item.merchantSuggested || remaining === 0;
            const picking = pickingItemId === item.id;
            return (
              <div
                key={item.id}
                className="rounded-panel border border-ajeeb-border/70 px-3 py-3"
              >
                <div className="flex items-start justify-between gap-2 text-sm">
                  <div>
                    <p className="font-semibold">{item.productName}</p>
                    <p className="text-xs font-medium text-ajeeb-muted">
                      {item.pickedQty > 0
                        ? ar
                          ? `متبقي ${remaining} من ${item.quantity} (${item.pickedQty} في سلة التوصيل)`
                          : `${remaining} left of ${item.quantity} (${item.pickedQty} in shipping cart)`
                        : ar
                          ? `متبقي ${remaining} من ${item.quantity}`
                          : `${remaining} left of ${item.quantity}`}
                    </p>
                  </div>
                  <span className="shrink-0 font-bold">
                    {formatSar(item.unitPriceSar * remaining, sar)}
                  </span>
                </div>
                {!pickLocked && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {remaining > 1 && !pickLocked && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        disabled={picking || pending}
                        onClick={() => onAddAllClick(item)}
                      >
                        {ar ? "إضافة الكل" : "Add all"}
                      </Button>
                      {addAllEditorId === item.id && (
                        <>
                          <label className="flex items-center gap-1 text-sm font-bold text-ajeeb-text">
                            <input
                              type="number"
                              min={1}
                              max={remaining}
                              inputMode="numeric"
                              autoFocus
                              value={addAllQtyByItem[item.id] ?? ""}
                              onChange={(e) =>
                                setAddAllQtyByItem((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  saveAddAllQty(item);
                                }
                              }}
                              className="h-9 w-16 rounded-btn border border-line px-2 text-center text-sm outline-none focus:border-brand"
                              aria-label={
                                ar
                                  ? `الكمية المتبقية المتوفرة من ${remaining}`
                                  : `Available quantity of the remaining ${remaining}`
                              }
                            />
                            <span className="text-ajeeb-muted">
                              / {remaining}
                            </span>
                          </label>
                          <Button
                            size="sm"
                            disabled={picking || pending}
                            onClick={() => saveAddAllQty(item)}
                          >
                            {ar ? "حفظ" : "Save"}
                          </Button>
                        </>
                      )}
                    </div>
                  )}
                  {!pickLocked && remaining === 1 && (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={picking || pending}
                      onClick={() =>
                        void pickIntoCart(item.id, item.pickedQty + 1)
                      }
                    >
                      {ar ? "إضافة واحدة" : "Add individual"}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={picking || pending || pickLocked}
                    onClick={() =>
                      run(() => markItemOutOfStockAction(locale, orderId, item.id))
                    }
                  >
                    {ar ? "غير متوفر" : "Out of stock"}
                  </Button>
                </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div>
        <p className="mb-3 text-sm font-extrabold text-ajeeb-text">
          {ar ? "سجل الطلب والمحادثة" : "Order timeline & chat"}
        </p>
        {messages.length === 0 ? (
          <p className="text-sm text-ajeeb-muted">
            {ar
              ? "لا توجد رسائل بعد. يمكن للمتجر والعميل التنسيق هنا أثناء التحضير."
              : "No messages yet. The store and customer can coordinate here while the order is prepared."}
          </p>
        ) : (
          <ol className="space-y-3">
            {messages.map((message) => (
              <li key={message.id} className="flex gap-3">
                <span
                  className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                    message.senderRole === "merchant"
                      ? "bg-ajeeb"
                      : "bg-ajeeb-green"
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-ajeeb-muted">
                    {senderLabel(message.senderRole, role, ar)} ·{" "}
                    {new Date(message.createdAt).toLocaleString(sar, {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-ajeeb-text">
                    {message.kind === "text"
                      ? message.body
                      : formatCollaborationEvent(message, locale)}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>

      {editable && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!chat.trim()) return;
            run(() => sendOrderChatMessageAction(locale, orderId, chat));
          }}
        >
          <textarea
            rows={3}
            value={chat}
            onChange={(e) => setChat(e.target.value)}
            placeholder={
              role === "merchant"
                ? ar
                  ? "اكتب للعميل عن الكمية أو التوفر…"
                  : "Message the customer about stock or availability…"
                : ar
                  ? "اكتب ردك للمتجر…"
                  : "Reply to the store…"
            }
            className="w-full rounded-panel border border-line px-3 py-2 text-sm outline-none focus:border-brand"
          />
          <Button type="submit" size="sm" disabled={pending || !chat.trim()}>
            {pending
              ? ar
                ? "جاري الإرسال…"
                : "Sending…"
              : ar
                ? "إرسال"
                : "Send"}
          </Button>
        </form>
      )}

      {error && <ErrorBanner message={error} />}
    </div>
  );
}
