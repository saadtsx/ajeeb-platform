import { formatSar } from "@/lib/utils";

/** Customer chat + responding to merchant stock updates. */
export const ORDER_EDITABLE_STATUSES = ["accepted", "preparing"] as const;

/** Merchant shelf pick console — one item at a time into the delivery cart. */
export const ORDER_PICK_STATUSES = ["preparing"] as const;

export type OrderMessageKind =
  | "text"
  | "qty_issue"
  | "item_updated"
  | "item_added"
  | "item_removed"
  | "substitution_proposed"
  | "substitution_accepted"
  | "substitution_rejected"
  | "below_min_order"
  | "min_order_met";

export type OrderMessage = {
  id: string;
  orderId: string;
  senderRole: "customer" | "merchant";
  kind: OrderMessageKind;
  body: string;
  payload: Record<string, unknown>;
  createdAt: string;
};

export type CollaborationCatalogProduct = {
  id: string;
  name: string;
  priceSar: number;
  stockQty: number;
  imageUrl?: string | null;
};

export type SubstituteOption = {
  productId: string;
  name: string;
  qty: number;
  unitPrice: number;
  description?: string | null;
  imageUrl?: string | null;
  stockQty?: number;
};

export type PendingSubstitution = {
  id: string;
  message: string;
  originalItemId: string;
  originalName: string;
  originalQty: number;
  remainingQty: number;
  options: SubstituteOption[];
  kind: "qty_revision" | "substitution";
};

export type CustomerQtyDecision = "accepted_revised_qty" | "removed_item";

export type ResolvedQtyRevision = {
  id: string;
  originalItemId: string;
  originalName: string;
  originalQty: number;
  remainingQty: number;
  customerResponse: CustomerQtyDecision;
};

export type OrderCollaborationItem = {
  id: string;
  merchantProductId: string;
  productName: string;
  unitPriceSar: number;
  quantity: number;
  pickedQty: number;
  lineTotalSar: number;
  merchantSuggested: boolean;
};

export function canEditOrderItems(status: string): boolean {
  return (ORDER_EDITABLE_STATUSES as readonly string[]).includes(status);
}

export function canMerchantPickItems(status: string): boolean {
  return (ORDER_PICK_STATUSES as readonly string[]).includes(status);
}

export function getPendingSubForItem(
  itemId: string,
  pendingSubstitutions: PendingSubstitution[]
): PendingSubstitution | undefined {
  return pendingSubstitutions.find((sub) => sub.originalItemId === itemId);
}

export function getResolvedRevisionForItem(
  itemId: string,
  resolvedQtyRevisions: ResolvedQtyRevision[]
): ResolvedQtyRevision | undefined {
  return resolvedQtyRevisions.find((row) => row.originalItemId === itemId);
}

/** Merchant changed qty or marked OOS — customer must accept or remove before delivery. */
export function needsCustomerQtyApproval(
  item: OrderCollaborationItem,
  draftSubstitutions: PendingSubstitution[],
  pendingSubstitutions: PendingSubstitution[],
  resolvedQtyRevisions: ResolvedQtyRevision[]
): boolean {
  if (item.merchantSuggested) return false;
  const resolved = getResolvedRevisionForItem(item.id, resolvedQtyRevisions);
  if (resolved?.customerResponse === "accepted_revised_qty") return false;
  if (getPendingSubForItem(item.id, pendingSubstitutions)) return true;
  if (getPendingSubForItem(item.id, draftSubstitutions)) return true;
  return item.pickedQty > 0 && item.pickedQty < item.quantity;
}

/** Full ordered qty picked with no merchant qty/OOS update — no customer sign-off needed. */
export function isFullQtyReadyForDelivery(
  item: OrderCollaborationItem,
  draftSubstitutions: PendingSubstitution[],
  pendingSubstitutions: PendingSubstitution[],
  resolvedQtyRevisions: ResolvedQtyRevision[]
): boolean {
  if (item.merchantSuggested) return true;
  if (needsCustomerQtyApproval(
    item,
    draftSubstitutions,
    pendingSubstitutions,
    resolvedQtyRevisions
  )) {
    return false;
  }
  const resolved = getResolvedRevisionForItem(item.id, resolvedQtyRevisions);
  if (resolved?.customerResponse === "accepted_revised_qty") return true;
  return item.pickedQty >= item.quantity;
}

/** Partial pick saved without a matching draft/pending change request. */
export function hasOrphanPartialPicks(
  items: OrderCollaborationItem[],
  stagedSubstitutions: PendingSubstitution[]
): boolean {
  return items.some((item) => {
    if (item.merchantSuggested) return false;
    if (hasPendingMerchantRecommendation(item.id, stagedSubstitutions)) {
      return false;
    }
    return item.pickedQty > 0 && item.pickedQty < item.quantity;
  });
}

export type ReadyForPickupBlockReason =
  | "finish_picking"
  | "notify_customer"
  | "awaiting_reply"
  | "awaiting_customer_confirm"
  | "below_min"
  | "orphan";

export function orderHadStoreQtyRevisions(input: {
  messages: OrderMessage[];
  resolvedQtyRevisions: ResolvedQtyRevision[];
}): boolean {
  if (input.resolvedQtyRevisions.length > 0) return true;
  return input.messages.some((message) => message.kind === "substitution_proposed");
}

export function getMerchantReadyForPickupState(input: {
  status: string;
  belowMinOrder: boolean;
  items: OrderCollaborationItem[];
  draftSubstitutions: PendingSubstitution[];
  pendingSubstitutions: PendingSubstitution[];
  resolvedQtyRevisions: ResolvedQtyRevision[];
  messages: OrderMessage[];
}): { blocked: boolean; reason?: ReadyForPickupBlockReason } {
  if (input.status !== "preparing") return { blocked: false };

  const staged = getMerchantStagedSubstitutions(
    input.draftSubstitutions,
    input.pendingSubstitutions
  );

  if (input.items.some((item) => isMerchantPickItem(item, staged))) {
    return { blocked: true, reason: "finish_picking" };
  }
  if (input.draftSubstitutions.length > 0) {
    return { blocked: true, reason: "notify_customer" };
  }
  if (input.pendingSubstitutions.length > 0) {
    return { blocked: true, reason: "awaiting_reply" };
  }
  if (hasOrphanPartialPicks(input.items, staged)) {
    return { blocked: true, reason: "orphan" };
  }
  if (input.belowMinOrder) {
    return { blocked: true, reason: "below_min" };
  }

  if (
    orderHadStoreQtyRevisions({
      messages: input.messages,
      resolvedQtyRevisions: input.resolvedQtyRevisions,
    }) &&
    !customerConfirmedOrderAfterUpdates(input.messages)
  ) {
    return { blocked: true, reason: "awaiting_customer_confirm" };
  }

  return { blocked: false };
}

export function readyForPickupBlockMessage(
  reason: ReadyForPickupBlockReason,
  locale: string
): string {
  const ar = locale === "ar";
  switch (reason) {
    case "finish_picking":
      return ar
        ? "أنهِ تجهيز كل المنتجات في تبويب تجهيز المنتجات أولاً."
        : "Finish picking every product in Pick items first.";
    case "notify_customer":
      return ar
        ? "أبلغ العميل بكل التحديثات قبل وضع الطلب جاهزاً للاستلام."
        : "Notify the customer of all updates before marking ready for pickup.";
    case "awaiting_reply":
      return ar
        ? "بانتظار رد العميل على الكميات المعدّلة أو المنتجات غير المتوفرة."
        : "Waiting for the customer to reply on revised quantities or out-of-stock items.";
    case "awaiting_customer_confirm":
      return ar
        ? "بانتظار أن يؤكّد العميل الطلب بعد تحديثات المتجر."
        : "Waiting for the customer to confirm the order after store updates.";
    case "below_min":
      return ar
        ? "الطلب أقل من الحد الأدنى. انتظر حتى يضيف العميل منتجات."
        : "Order is below the minimum. Wait until the customer adds products.";
    case "orphan":
      return ar
        ? "أبلغ العميل بكل التحديثات قبل وضع الطلب جاهزاً للاستلام."
        : "Notify the customer of all updates before marking ready for pickup.";
  }
}

export function customerConfirmedOrderAfterUpdates(
  messages: OrderMessage[]
): boolean {
  const lastConfirm = latestMatchingMessageTime(messages, (message) =>
    message.senderRole === "customer" &&
    (message.payload.orderConfirmedAfterUpdates === true ||
      message.body.includes("confirmed the order after store updates") ||
      message.body.includes("أكّد العميل الطلب بعد"))
  );
  if (!lastConfirm) return false;

  const lastMerchantBatch = latestMatchingMessageTime(
    messages,
    (message) => message.kind === "substitution_proposed"
  );
  if (!lastMerchantBatch) return true;
  return lastConfirm >= lastMerchantBatch;
}

/** Customer answered all store updates — choose to add more items or confirm the order. */
export function showCustomerOrderChoice(input: {
  role: "customer" | "merchant";
  editable: boolean;
  customerActionRequired: boolean;
  pendingSubstitutions: PendingSubstitution[];
  resolvedQtyRevisions: ResolvedQtyRevision[];
  messages: OrderMessage[];
  belowMinOrder: boolean;
}): boolean {
  if (input.role !== "customer") return false;
  if (!input.editable) return false;
  if (input.pendingSubstitutions.length > 0) return false;
  if (customerConfirmedOrderAfterUpdates(input.messages)) return false;

  const hadStoreQtyUpdates =
    input.resolvedQtyRevisions.length > 0 ||
    input.messages.some((message) => message.kind === "substitution_proposed");

  if (input.belowMinOrder && (hadStoreQtyUpdates || input.customerActionRequired)) {
    return true;
  }

  return hadStoreQtyUpdates;
}

export function orderHasPendingCustomerQtyApprovals(input: {
  items: OrderCollaborationItem[];
  draftSubstitutions: PendingSubstitution[];
  pendingSubstitutions: PendingSubstitution[];
  resolvedQtyRevisions: ResolvedQtyRevision[];
}): boolean {
  return input.items.some((item) =>
    needsCustomerQtyApproval(
      item,
      input.draftSubstitutions,
      input.pendingSubstitutions,
      input.resolvedQtyRevisions
    )
  );
}

/** Customer removed a line that no longer exists on the order. */
export function getCustomerRemovedCartEntries(
  items: OrderCollaborationItem[],
  resolvedQtyRevisions: ResolvedQtyRevision[]
): ResolvedQtyRevision[] {
  const liveIds = new Set(items.map((item) => item.id));
  return resolvedQtyRevisions.filter(
    (row) =>
      row.customerResponse === "removed_item" && !liveIds.has(row.originalItemId)
  );
}

export function getMerchantStagedSubstitutions(
  draftSubstitutions: PendingSubstitution[],
  pendingSubstitutions: PendingSubstitution[]
): PendingSubstitution[] {
  return [...draftSubstitutions, ...pendingSubstitutions];
}

/** Units still to pick from the shelf (excludes qty already in the shipping cart). */
export function remainingPickQty(item: OrderCollaborationItem): number {
  if (item.merchantSuggested) return 0;
  const picked = Math.min(Math.max(item.pickedQty, 0), item.quantity);
  return Math.max(0, item.quantity - picked);
}

function latestMatchingMessageTime(
  messages: OrderMessage[],
  matches: (message: OrderMessage) => boolean
): number {
  let latest = 0;
  for (const message of messages) {
    if (!matches(message)) continue;
    const parsed = Date.parse(message.createdAt);
    if (Number.isFinite(parsed) && parsed > latest) latest = parsed;
  }
  return latest;
}

/** Merchant staged or sent a stock update for this line. */
export function hasPendingMerchantRecommendation(
  itemId: string,
  stagedSubstitutions: PendingSubstitution[]
): boolean {
  return getPendingSubForItem(itemId, stagedSubstitutions) != null;
}

/** Items staged for delivery (picked qty, customer-approved suggestions, or awaiting customer reply). */
export function isMerchantShippingCartItem(
  item: OrderCollaborationItem,
  stagedSubstitutions: PendingSubstitution[]
): boolean {
  if (item.merchantSuggested) return true;
  if (hasPendingMerchantRecommendation(item.id, stagedSubstitutions)) {
    return true;
  }
  const picked = Math.min(Math.max(item.pickedQty, 0), item.quantity);
  return picked > 0;
}

/** Items still to pick from the shelf (remaining qty only — not already in shipping cart). */
export function isMerchantPickItem(
  item: OrderCollaborationItem,
  stagedSubstitutions: PendingSubstitution[]
): boolean {
  if (item.merchantSuggested) return false;
  if (hasPendingMerchantRecommendation(item.id, stagedSubstitutions)) {
    return false;
  }
  return remainingPickQty(item) > 0;
}

export function formatCustomerStoreUpdatePrompt(
  sub: PendingSubstitution,
  locale: string
): string {
  const ar = locale === "ar";
  if (sub.remainingQty <= 0) {
    return ar
      ? `${sub.originalName} غير متوفر في المتجر.`
      : `${sub.originalName} is not in stock.`;
  }
  return ar
    ? `طلبت ${sub.originalQty} من ${sub.originalName} والمتجر يستطيع توصيل ${sub.remainingQty} فقط. هل ترغب بالمتابعة بالكمية المعدّلة؟`
    : `You ordered ${sub.originalQty} of ${sub.originalName} but the merchant can deliver only ${sub.remainingQty}. Do you wish to continue with the revised qty?`;
}

export function formatCollaborationEvent(
  message: OrderMessage,
  locale: string
): string {
  const ar = locale === "ar";
  switch (message.kind) {
    case "qty_issue":
      return message.body;
    case "item_updated": {
      const name = String(message.payload.productName ?? "");
      const qty = Number(message.payload.quantity ?? 0);
      return ar
        ? `تم تحديث الكمية: ${name} × ${qty}`
        : `Quantity updated: ${name} × ${qty}`;
    }
    case "item_added": {
      const name = String(message.payload.productName ?? "");
      const qty = Number(message.payload.quantity ?? 0);
      return ar
        ? `أُضيف إلى الطلب: ${name} × ${qty}`
        : `Added to order: ${name} × ${qty}`;
    }
    case "item_removed": {
      const name = String(message.payload.productName ?? "");
      return ar ? `أُزيل من الطلب: ${name}` : `Removed from order: ${name}`;
    }
    case "substitution_proposed":
      return message.body;
    case "substitution_accepted":
      return message.body;
    case "substitution_rejected":
      return ar ? "رفض العميل البديل." : "Customer declined the substitute.";
    case "below_min_order": {
      const min = Number(message.payload.minOrderSar ?? 0);
      return ar
        ? `الطلب أقل من الحد الأدنى (${formatSar(min, "ar-SA")}). أضف منتجات للمتابعة.`
        : `Order is below the minimum (${formatSar(min, "en-SA")}). Add products to continue.`;
    }
    case "min_order_met":
      return ar
        ? "وصل الطلب للحد الأدنى. يمكن للمتجر متابعة التحضير."
        : "Minimum order is met. The store can continue preparing.";
    default:
      return message.body;
  }
}
