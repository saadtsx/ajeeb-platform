"use client";

import { DriverDeliveryActions } from "@/components/driver/delivery-actions";
import { useDriverDeliveryLive } from "@/lib/realtime/driver-delivery-context";
import { useDriverOfflinePickupGuard } from "@/components/driver/use-driver-offline-pickup-guard";
import type { DeliveryStatus } from "@/lib/deliveries/statuses";

export function DriverDeliveryActionsLive({
  locale,
  orderId,
  orderReadyForPickup = false,
  hasProof,
  driverOnline = true,
}: {
  locale: string;
  orderId: string;
  orderReadyForPickup?: boolean;
  hasProof: boolean;
  driverOnline?: boolean;
}) {
  const { status, setStatus } = useDriverDeliveryLive();
  const { modal, promptGoOnline } = useDriverOfflinePickupGuard(locale);

  return (
    <>
      {modal}
      <DriverDeliveryActions
        locale={locale}
        orderId={orderId}
        currentStatus={status}
        orderReadyForPickup={orderReadyForPickup}
        hasProof={hasProof}
        driverOnline={driverOnline}
        onOfflinePickupAttempt={promptGoOnline}
        onStatusUpdated={(next) => setStatus(next as DeliveryStatus)}
      />
    </>
  );
}
