import {
  canTransferDelivery,
  type DeliveryStatus,
} from "@/lib/deliveries/statuses";
import { errorMessage } from "@/lib/errors/messages";

export type TransferRpcRow = {
  delivery_id: string;
  order_id: string;
  previous_driver_id: string;
  new_driver_id: string;
};

/** Domain error codes raised by transfer_delivery_atomic. */
export const TRANSFER_RPC_ERROR_CODES = [
  "not_authenticated",
  "not_authorized",
  "order_not_found",
  "delivery_not_found",
  "delivery_changed",
  "driver_changed",
  "same_driver",
  "not_transferable_status",
  "proof_exists",
  "driver_not_found",
  "driver_not_available",
] as const;

export type TransferRpcErrorCode = (typeof TRANSFER_RPC_ERROR_CODES)[number];

export function parseTransferRpcErrorCode(message: string): string {
  return message.split(":")[0]?.trim() ?? message;
}

export function isKnownTransferRpcErrorCode(
  code: string
): code is TransferRpcErrorCode {
  return (TRANSFER_RPC_ERROR_CODES as readonly string[]).includes(code);
}

function transferUnexpectedError(locale: string): string {
  return locale === "ar"
    ? "تعذر نقل التوصيل. يرجى المحاولة مرة أخرى."
    : "Could not transfer the delivery. Please try again.";
}

export function mapTransferRpcError(message: string, locale: string): string {
  const code = parseTransferRpcErrorCode(message);
  if (!isKnownTransferRpcErrorCode(code)) {
    return transferUnexpectedError(locale);
  }

  switch (code) {
    case "not_authenticated":
      return errorMessage("notAuthenticated", locale);
    case "not_authorized":
      return errorMessage("notAuthorized", locale);
    case "order_not_found":
    case "delivery_not_found":
      return errorMessage("orderNotFound", locale);
    case "delivery_changed":
    case "driver_changed":
      return locale === "ar"
        ? "تغيّرت حالة التوصيل. يرجى تحديث الصفحة والمحاولة مرة أخرى."
        : "Delivery state changed. Please refresh and try again.";
    case "same_driver":
      return locale === "ar" ? "اختر سائقاً مختلفاً." : "Choose a different driver.";
    case "not_transferable_status":
      return locale === "ar"
        ? "لا يمكن نقل الطلب بعد استلامه من المتجر."
        : "Cannot transfer after the order has been picked up.";
    case "proof_exists":
      return locale === "ar"
        ? "لا يمكن نقل الطلب بعد رفع إثبات التسليم."
        : "Cannot transfer after delivery proof has been uploaded.";
    case "driver_not_found":
    case "driver_not_available":
      return locale === "ar" ? "السائق غير متاح." : "Driver is not available.";
    default:
      return transferUnexpectedError(locale);
  }
}

export type TransferBlockReason =
  | "not_transferable_status"
  | "same_driver"
  | "current_driver_online"
  | "new_driver_offline";

export type TransferEligibility =
  | { ok: true }
  | { ok: false; reason: TransferBlockReason };

/**
 * Pure transfer rules: offline previous driver → online replacement,
 * only before pickup.
 */
export function evaluateTransferEligibility(input: {
  deliveryStatus: DeliveryStatus;
  currentDriverId: string;
  newDriverId: string;
  currentDriverOnline: boolean;
  newDriverOnline: boolean;
}): TransferEligibility {
  if (!canTransferDelivery(input.deliveryStatus)) {
    return { ok: false, reason: "not_transferable_status" };
  }
  if (input.currentDriverId === input.newDriverId) {
    return { ok: false, reason: "same_driver" };
  }
  if (input.currentDriverOnline) {
    return { ok: false, reason: "current_driver_online" };
  }
  if (!input.newDriverOnline) {
    return { ok: false, reason: "new_driver_offline" };
  }
  return { ok: true };
}

/** Whether a realtime delivery row still belongs on this driver's board. */
export function deliveryBelongsToDriver(
  driverId: string,
  rowDriverId: string | null | undefined
): boolean {
  return rowDriverId != null && rowDriverId === driverId;
}

/**
 * Previous-driver card removal: when driver_id moves away, or the row is
 * deleted/transferred, drop it from the local list.
 */
export function shouldRemoveDeliveryCard(input: {
  viewerDriverId: string;
  newDriverId?: string | null;
  oldDriverId?: string | null;
  deleted?: boolean;
}): boolean {
  if (input.deleted) {
    return (
      input.oldDriverId === input.viewerDriverId ||
      input.newDriverId === input.viewerDriverId
    );
  }
  if (
    input.oldDriverId === input.viewerDriverId &&
    input.newDriverId != null &&
    input.newDriverId !== input.viewerDriverId
  ) {
    return true;
  }
  if (
    input.newDriverId != null &&
    !deliveryBelongsToDriver(input.viewerDriverId, input.newDriverId)
  ) {
    return true;
  }
  return false;
}

export function removeDeliveryFromList<T extends { orderId: string }>(
  items: T[],
  orderId: string
): T[] {
  return items.filter((d) => d.orderId !== orderId);
}
