import type { DeliveryStatus } from "@/lib/deliveries/statuses";

export type HistoryEntry = {
  status: string;
  note: string | null;
  created_at: string;
};

export type CustomerDriverContact = {
  full_name: string;
  phone: string | null;
};

export type CustomerOrderDriverResult = {
  driverId: string | null;
  driver: CustomerDriverContact | null;
};

export type CustomerDriverLoadState =
  | "NO_DRIVER"
  | "DRIVER_LOADING"
  | "DRIVER_AVAILABLE"
  | "DRIVER_UNAVAILABLE"
  | "DRIVER_FETCH_ERROR";

export type MerchantDeliverySnapshot = {
  id: string;
  status: DeliveryStatus;
  driverName: string | null;
  driverPhone: string | null;
  deliveredAt: string | null;
  proofImageUrl: string | null;
};

export type CustomerOrderListItem = {
  id: string;
  orderNumber: string;
  status: string;
  totalSar: number;
  createdAt: string;
  storeName: string;
};

export type MerchantOrderListItem = {
  id: string;
  orderNumber: string;
  status: string;
  totalSar: number;
  deliveryAddress: string;
  customerName: string;
  customerPhone: string;
  customerActionRequired?: boolean;
};

export type DriverDeliveryListItem = {
  orderId: string;
  orderNumber: string;
  merchantName: string;
  merchantNameAr: string | null;
  deliveryAddress: string;
  totalSar: number;
  orderStatus: string;
  deliveryStatus: DeliveryStatus;
};

export type AdminOrderListItem = {
  id: string;
  orderNumber: string;
  customerName: string;
  merchantName: string;
  driverName: string | null;
  status: string;
  totalSar: number;
  paymentMethod: string;
  createdAt: string;
  deliveryStatus: string | null;
};

export type MerchantRecentOrder = {
  id: string;
  orderNumber: string;
  status: string;
  totalSar: number;
  createdAt: string;
  customerName: string;
};

const NEW_ORDER_STATUSES = new Set(["placed", "pending"]);

export function isNewMerchantOrderStatus(status: string) {
  return NEW_ORDER_STATUSES.has(status);
}
