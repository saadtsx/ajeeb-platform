"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { formatMinimumOrder, formatSar } from "@/lib/utils";
import {
  buildActiveOrderContext,
  clearActiveOrder,
  writeActiveOrder,
} from "@/lib/cart/active-order";
import {
  buildCartItemsFromOrder,
  type OrderProductCartMeta,
} from "@/lib/cart/order-sync";
import { useCart } from "@/lib/cart/use-cart";
import type {
  OrderCollaborationItem,
  ResolvedQtyRevision,
} from "@/lib/orders/collaboration";
import { confirmOrderAfterUpdatesAction } from "@/server/actions/order-collaboration";

export function CustomerOrderChoiceBanner({
  locale,
  orderId,
  belowMinOrder,
  minOrderSar,
  subtotalSar,
  items,
  resolvedQtyRevisions,
  productCartMetaById,
  merchantId,
  merchantName,
  merchantDeliveryFeeSar,
  freeDeliveryThresholdSar,
  storeHref,
  pending,
  onConfirm,
}: {
  locale: string;
  orderId: string;
  belowMinOrder: boolean;
  minOrderSar: number;
  subtotalSar: number;
  items: OrderCollaborationItem[];
  resolvedQtyRevisions: ResolvedQtyRevision[];
  productCartMetaById: Record<string, OrderProductCartMeta>;
  merchantId?: string | null;
  merchantName?: string;
  merchantDeliveryFeeSar: number;
  freeDeliveryThresholdSar: number;
  storeHref: string | null;
  pending: boolean;
  onConfirm: (action: () => Promise<{ error?: string }>) => void;
}) {
  const ar = locale === "ar";
  const sar = ar ? "ar-SA" : "en-SA";
  const router = useRouter();
  const { replaceMerchantGroup } = useCart();

  function handleContinueShopping() {
    if (!storeHref || !merchantId || !merchantName) {
      if (storeHref) router.push(storeHref);
      return;
    }
    const cartItems = buildCartItemsFromOrder(
      items,
      resolvedQtyRevisions,
      productCartMetaById
    );
    replaceMerchantGroup(merchantId, merchantName, cartItems, {
      deliveryFeeSar: merchantDeliveryFeeSar,
      minOrderSar,
      freeDeliveryThresholdSar,
    });
    writeActiveOrder(
      buildActiveOrderContext(
        orderId,
        merchantId,
        items,
        resolvedQtyRevisions
      )
    );
    router.push(storeHref);
  }

  return (
    <div className="rounded-panel border border-violet-200 bg-violet-50/80 p-4 text-sm">
      <p className="font-extrabold text-violet-900">
        {ar
          ? "هل ترغب بمتابعة التسوق أم تأكيد الطلب؟"
          : "Do you wish to continue shopping or place order?"}
      </p>
      <p className="mt-1 text-violet-800">
        {belowMinOrder
          ? ar
            ? `الإجمالي الحالي ${formatSar(subtotalSar, sar)} أقل من ${formatMinimumOrder(minOrderSar, sar)}. أضف منتجات ثم أكّد الطلب.`
            : `Current subtotal ${formatSar(subtotalSar, sar)} is below ${formatMinimumOrder(minOrderSar, sar)}. Add products, then place order.`
          : ar
            ? "ردّيت على كل تحديثات المتجر. يمكنك إضافة منتجات أو تأكيد الطلب كما هو."
            : "You replied to all store updates. Add more products or confirm the order as it is."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {storeHref ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="bg-white text-ajeeb ring-1 ring-violet-200 hover:bg-violet-50"
            onClick={handleContinueShopping}
          >
            {ar ? "متابعة التسوق" : "Continue shopping"}
          </Button>
        ) : null}
        <Button
          size="sm"
          disabled={pending || belowMinOrder}
          onClick={() =>
            onConfirm(async () => {
              const result = await confirmOrderAfterUpdatesAction(
                locale,
                orderId
              );
              if (!result.error) clearActiveOrder();
              return result;
            })
          }
        >
          {ar ? "تأكيد الطلب" : "Place order"}
        </Button>
      </div>
    </div>
  );
}
