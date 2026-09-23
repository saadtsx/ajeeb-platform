export const DELIVERY_STATUSES = [
  "assigned",
  "arrived_at_store",
  "picked_up",
  "arrived_at_customer",
  "delivered",
  "failed_delivery",
] as const;

export type DeliveryStatus = (typeof DELIVERY_STATUSES)[number];

export const DRIVER_ORDER_STATUSES = [
  "driver_assigned",
  "picked_up",
  "on_the_way",
  "delivered",
] as const;

export type DriverOrderStatus = (typeof DRIVER_ORDER_STATUSES)[number];

export const ACTIVE_DELIVERY_STATUSES: DeliveryStatus[] = [
  "assigned",
  "arrived_at_store",
  "picked_up",
  "arrived_at_customer",
];

/** Delivery can be reassigned when the assigned driver goes offline (before pickup). */
export const TRANSFERABLE_DELIVERY_STATUSES: DeliveryStatus[] = [
  "assigned",
  "arrived_at_store",
];

export function canTransferDelivery(status: DeliveryStatus): boolean {
  return TRANSFERABLE_DELIVERY_STATUSES.includes(status);
}

export function isDeliveryStatus(value: string): value is DeliveryStatus {
  return DELIVERY_STATUSES.includes(value as DeliveryStatus);
}

export const DELIVERY_STATUS_LABELS: Record<
  DeliveryStatus,
  { en: string; ar: string }
> = {
  assigned: { en: "Assigned", ar: "تم التعيين" },
  arrived_at_store: { en: "Arrived at store", ar: "وصل للمتجر" },
  picked_up: { en: "Picked up", ar: "تم الاستلام" },
  arrived_at_customer: { en: "Arrived at customer", ar: "وصل للعميل" },
  delivered: { en: "Delivered", ar: "تم التسليم" },
  failed_delivery: { en: "Failed delivery", ar: "فشل التسليم" },
};

export const ORDER_STATUS_LABELS: Record<string, { en: string; ar: string }> = {
  placed: { en: "Order placed", ar: "تم الطلب" },
  pending: { en: "Pending", ar: "قيد الانتظار" },
  accepted: { en: "Accepted", ar: "مقبول" },
  rejected: { en: "Rejected", ar: "مرفوض" },
  preparing: { en: "Preparing", ar: "قيد التحضير" },
  ready_for_pickup: { en: "Ready for pickup", ar: "جاهز للاستلام" },
  driver_assigned: { en: "Driver assigned", ar: "تم تعيين السائق" },
  arrived_at_store: { en: "Driver arrived at store", ar: "وصل السائق للمتجر" },
  picked_up: { en: "On the way", ar: "في الطريق" },
  on_the_way: { en: "On the way", ar: "في الطريق" },
  arrived_at_customer: {
    en: "Arrived at customer",
    ar: "وصل السائق للعميل",
  },
  out_for_delivery: { en: "Out for delivery", ar: "خارج للتوصيل" },
  delivered: { en: "Delivered", ar: "تم التسليم" },
  delivery_failed: { en: "Delivery failed", ar: "فشل التسليم" },
  cancelled: { en: "Cancelled", ar: "ملغي" },
};

/** Descriptions shown under status labels for customer/merchant tracking. */
export const ORDER_STATUS_DESCRIPTIONS: Record<
  string,
  { en: string; ar: string }
> = {
  pending: {
    en: "Waiting for merchant to accept order",
    ar: "بانتظار قبول التاجر للطلب",
  },
  accepted: {
    en: "Merchant has accepted the order",
    ar: "قبل التاجر الطلب",
  },
  picked_up: {
    en: "Driver has picked up order - on the way for delivery",
    ar: "استلم السائق الطلب - في الطريق للتوصيل",
  },
  on_the_way: {
    en: "Driver has picked up order - on the way for delivery",
    ar: "استلم السائق الطلب - في الطريق للتوصيل",
  },
};

/** Valid next delivery status from current status */
export function nextDeliveryStatuses(current: DeliveryStatus): DeliveryStatus[] {
  switch (current) {
    case "assigned":
      return ["arrived_at_store", "failed_delivery"];
    case "arrived_at_store":
      return ["picked_up", "failed_delivery"];
    case "picked_up":
      return ["arrived_at_customer", "failed_delivery"];
    case "arrived_at_customer":
      return ["delivered", "failed_delivery"];
    default:
      return [];
  }
}
