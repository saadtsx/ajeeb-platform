export const ORDER_STATUSES = [
  "placed",
  "pending",
  "accepted",
  "rejected",
  "preparing",
  "ready_for_pickup",
  "driver_assigned",
  "arrived_at_store",
  "picked_up",
  "on_the_way",
  "arrived_at_customer",
  "out_for_delivery",
  "delivered",
  "delivery_failed",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ACTIVE_ORDER_STATUSES: OrderStatus[] = [
  "placed",
  "pending",
  "accepted",
  "preparing",
  "ready_for_pickup",
  "driver_assigned",
  "arrived_at_store",
  "picked_up",
  "on_the_way",
  "arrived_at_customer",
  "out_for_delivery",
];

/** Customer can cancel until the driver has picked up the order. */
export const CUSTOMER_CANCELLABLE_STATUSES: OrderStatus[] = [
  "placed",
  "pending",
  "accepted",
  "preparing",
  "ready_for_pickup",
  "driver_assigned",
  "arrived_at_store",
];

/** Past orders shown in the customer history tab. */
export const CUSTOMER_HISTORY_STATUSES: OrderStatus[] = [
  "delivered",
  "cancelled",
  "rejected",
  "delivery_failed",
];

export function canCustomerCancelOrder(status: string): boolean {
  return CUSTOMER_CANCELLABLE_STATUSES.includes(status as OrderStatus);
}

export function isCustomerHistoryOrder(status: string): boolean {
  return CUSTOMER_HISTORY_STATUSES.includes(status as OrderStatus);
}

export const MERCHANT_ASSIGN_DRIVER_STATUSES: OrderStatus[] = [
  "preparing",
  "ready_for_pickup",
];

/** After accept, merchant may cancel until the driver has picked up. */
export const MERCHANT_CANCELLABLE_STATUSES: OrderStatus[] = [
  "accepted",
  "preparing",
  "ready_for_pickup",
  "driver_assigned",
  "arrived_at_store",
];

export function canMerchantCancelOrder(status: string): boolean {
  return MERCHANT_CANCELLABLE_STATUSES.includes(status as OrderStatus);
}

// Statuses where the merchant kitchen action bar can appear.
export const MERCHANT_ORDER_ACTION_STATUSES: OrderStatus[] = [
  "placed",
  "pending",
  "accepted",
  "preparing",
];

/** Sequential merchant kitchen actions for the current order status. */
export function merchantNextActions(currentStatus: string): OrderStatus[] {
  switch (currentStatus) {
    case "placed":
    case "pending":
      return ["accepted", "rejected"];
    case "accepted":
      return ["preparing"];
    case "preparing":
      return ["ready_for_pickup"];
    default:
      return [];
  }
}

export function canMerchantTransition(
  currentStatus: string,
  nextStatus: OrderStatus
): boolean {
  return merchantNextActions(currentStatus).includes(nextStatus);
}

/**
 * Driver may pick up only after the merchant marks ready_for_pickup
 * (current status or a history entry).
 */
export function canDriverPickUpOrder(
  orderStatus: string,
  merchantMarkedReady = false
): boolean {
  return merchantMarkedReady || orderStatus === "ready_for_pickup";
}

export function isOrderStatus(value: string): value is OrderStatus {
  return ORDER_STATUSES.includes(value as OrderStatus);
}

/** Customer may view assigned driver contact during active delivery. */
export const CUSTOMER_DRIVER_VISIBLE_STATUSES: OrderStatus[] = [
  "driver_assigned",
  "arrived_at_store",
  "picked_up",
  "on_the_way",
  "arrived_at_customer",
];

export function isCustomerDriverContactVisible(status: string): boolean {
  return CUSTOMER_DRIVER_VISIBLE_STATUSES.includes(status as OrderStatus);
}
