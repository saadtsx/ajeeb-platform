import type { DeliveryStatus } from "@/lib/deliveries/statuses";

export type DriverBoardItem = {
  orderId: string;
  orderNumber: string;
  merchantName: string;
  merchantNameAr: string | null;
  deliveryAddress: string;
  totalSar: number;
  orderStatus: string;
  deliveryStatus: DeliveryStatus;
  assignedAt?: string | null;
  pickedUpAt?: string | null;
  deliveredAt?: string | null;
};

function isToday(iso: string | null | undefined) {
  if (!iso) return false;
  const d = new Date(iso);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

export function cardVariantForDeliveryStatus(
  status: DeliveryStatus
): "pickup" | "on_the_way" | "delivered" {
  if (status === "delivered") return "delivered";
  if (status === "picked_up" || status === "arrived_at_customer") {
    return "on_the_way";
  }
  return "pickup";
}

export function categorizeDriverBoard(items: DriverBoardItem[]) {
  return {
    toPickup: items.filter(
      (d) =>
        d.deliveryStatus === "assigned" ||
        d.deliveryStatus === "arrived_at_store"
    ),
    onTheWay: items.filter(
      (d) =>
        d.deliveryStatus === "picked_up" ||
        d.deliveryStatus === "arrived_at_customer"
    ),
    deliveredToday: items.filter(
      (d) => d.deliveryStatus === "delivered" && isToday(d.deliveredAt)
    ),
  };
}
