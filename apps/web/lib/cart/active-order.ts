import type {
  OrderCollaborationItem,
  ResolvedQtyRevision,
} from "@/lib/orders/collaboration";
import { CART_UPDATED_EVENT } from "./storage";

export const ACTIVE_ORDER_STORAGE_KEY = "ajeeb_active_order";

export type ActiveOrderContext = {
  orderId: string;
  merchantId: string;
  orderItemIdByProductId: Record<string, string>;
};

export function buildActiveOrderContext(
  orderId: string,
  merchantId: string,
  items: OrderCollaborationItem[],
  resolvedQtyRevisions: ResolvedQtyRevision[]
): ActiveOrderContext {
  const removedItemIds = new Set(
    resolvedQtyRevisions
      .filter((row) => row.customerResponse === "removed_item")
      .map((row) => row.originalItemId)
  );
  const orderItemIdByProductId: Record<string, string> = {};
  for (const item of items) {
    if (item.quantity > 0 && !removedItemIds.has(item.id)) {
      orderItemIdByProductId[item.merchantProductId] = item.id;
    }
  }
  return { orderId, merchantId, orderItemIdByProductId };
}

export function readActiveOrder(): ActiveOrderContext | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(ACTIVE_ORDER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveOrderContext;
    if (
      typeof parsed.orderId === "string" &&
      typeof parsed.merchantId === "string" &&
      parsed.orderItemIdByProductId &&
      typeof parsed.orderItemIdByProductId === "object"
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function writeActiveOrder(context: ActiveOrderContext | null) {
  if (typeof window === "undefined") return;
  if (!context) {
    localStorage.removeItem(ACTIVE_ORDER_STORAGE_KEY);
  } else {
    localStorage.setItem(ACTIVE_ORDER_STORAGE_KEY, JSON.stringify(context));
  }
  window.dispatchEvent(new CustomEvent(CART_UPDATED_EVENT));
}

export function clearActiveOrder() {
  writeActiveOrder(null);
}

/** Active order applies when the cart includes that merchant's group. */
export function activeOrderForCart(
  context: ActiveOrderContext | null,
  merchantIds: string[]
): ActiveOrderContext | null {
  if (!context) return null;
  return merchantIds.includes(context.merchantId) ? context : null;
}
