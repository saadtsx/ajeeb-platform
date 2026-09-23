"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { updateDeliveryStatusAction } from "@/server/actions/deliveries";
import { ErrorBanner } from "@/components/shared/error-banner";
import { SuccessBanner } from "@/components/shared/success-banner";
import {
  DELIVERY_STATUS_LABELS,
  nextDeliveryStatuses,
  type DeliveryStatus,
} from "@/lib/deliveries/statuses";

const ACTION_LABELS: Record<
  DeliveryStatus,
  { en: string; ar: string; variant?: "primary" | "secondary" | "danger" }
> = {
  assigned: { en: "", ar: "" },
  arrived_at_store: {
    en: "Arrived at store",
    ar: "وصلت للمتجر",
    variant: "primary",
  },
  picked_up: {
    en: "Picked up from store",
    ar: "تم الاستلام من المتجر",
    variant: "primary",
  },
  arrived_at_customer: {
    en: "Arrived at customer",
    ar: "وصلت للعميل",
    variant: "primary",
  },
  delivered: { en: "Mark delivered", ar: "تم التسليم", variant: "primary" },
  failed_delivery: {
    en: "Failed delivery",
    ar: "فشل التسليم",
    variant: "danger",
  },
};

export function DriverDeliveryActions({
  locale,
  orderId,
  currentStatus,
  orderReadyForPickup = false,
  hasProof,
  driverOnline = true,
  onOfflinePickupAttempt,
  onStatusUpdated,
}: {
  locale: string;
  orderId: string;
  currentStatus: DeliveryStatus;
  /** True when merchant has marked ready_for_pickup (history or status). */
  orderReadyForPickup?: boolean;
  hasProof: boolean;
  driverOnline?: boolean;
  onOfflinePickupAttempt?: () => void;
  onStatusUpdated?: (status: DeliveryStatus) => void;
}) {
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const router = useRouter();
  const [failureNote, setFailureNote] = useState("");

  const storeReady = orderReadyForPickup;

  const next = nextDeliveryStatuses(currentStatus).filter((status) => {
    if (status === "picked_up" && !storeReady) return false;
    return true;
  });

  async function run(status: DeliveryStatus) {
    if (!driverOnline) {
      onOfflinePickupAttempt?.();
      return;
    }

    setLoading(status);
    setError(null);
    setSuccess(null);
    const result = await updateDeliveryStatusAction(
      locale,
      orderId,
      status,
      status === "failed_delivery" ? failureNote : undefined
    );
    if (result?.error) {
      setError(result.error);
    } else {
      const label = ACTION_LABELS[status];
      setSuccess(
        locale === "ar" ? label.ar || "تم التحديث" : label.en || "Updated"
      );
      onStatusUpdated?.(status);
      if (!onStatusUpdated) router.refresh();
    }
    setLoading(null);
  }

  if (currentStatus === "delivered" || currentStatus === "failed_delivery") {
    return (
      <p className="text-sm font-semibold text-brand">
        {DELIVERY_STATUS_LABELS[currentStatus][locale === "ar" ? "ar" : "en"]}
      </p>
    );
  }

  return (
    <div className="space-y-3 pb-2">
      <p className="text-sm text-ink-muted">
        {DELIVERY_STATUS_LABELS[currentStatus][locale === "ar" ? "ar" : "en"]}
      </p>
      {currentStatus === "arrived_at_store" && !storeReady && (
        <p className="text-sm font-semibold text-status-warn">
          {locale === "ar"
            ? "بانتظار المتجر لتحديد الطلب كجاهز للاستلام."
            : "Waiting for the store to mark this order ready for pickup."}
        </p>
      )}
      {next.map((status) => {
        const label = ACTION_LABELS[status];
        if (!label.en && status !== "failed_delivery") return null;
        const disabled =
          loading !== null || (status === "delivered" && !hasProof);

        return (
          <Button
            key={status}
            fullWidth
            size="lg"
            variant={label.variant ?? "secondary"}
            disabled={disabled}
            onClick={() => run(status)}
            className="touch-manipulation min-h-[48px]"
          >
            {loading === status
              ? locale === "ar"
                ? "جاري التحديث…"
                : "Updating…"
              : locale === "ar"
                ? label.ar
                : label.en}
          </Button>
        );
      })}
      {next.includes("failed_delivery") && (
        <textarea
          className="w-full rounded-panel border border-line p-3 text-sm"
          rows={2}
          placeholder={
            locale === "ar" ? "سبب الفشل (اختياري)" : "Failure reason (optional)"
          }
          value={failureNote}
          onChange={(e) => setFailureNote(e.target.value)}
        />
      )}
      {currentStatus === "arrived_at_customer" && !hasProof && (
        <p className="text-sm text-status-warn">
          {locale === "ar"
            ? "ارفع صورة إثبات التسليم قبل تأكيد التسليم."
            : "Upload delivery proof before marking delivered."}
        </p>
      )}
      {success && <SuccessBanner message={success} />}
      {error && <ErrorBanner message={error} />}
    </div>
  );
}
