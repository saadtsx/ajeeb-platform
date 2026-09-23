"use client";

import { Card, CardContent } from "@/components/ui/card";
import { DELIVERY_STATUS_LABELS } from "@/lib/deliveries/statuses";
import type { DeliveryStatus } from "@/lib/deliveries/statuses";
import { useMerchantOrderLive } from "@/lib/realtime/merchant-order-context";
import type { MerchantDeliverySnapshot } from "@/lib/realtime/types";

export function MerchantDeliveryCardLive({
  locale,
  initialDelivery,
}: {
  locale: string;
  initialDelivery: MerchantDeliverySnapshot | null;
}) {
  const { delivery, statusRevision } = useMerchantOrderLive();
  const active = delivery ?? initialDelivery;

  if (!active) return null;

  return (
    <Card>
      <CardContent className="space-y-2 p-4 text-sm">
        <p className="font-bold">{locale === "ar" ? "التوصيل" : "Delivery"}</p>
        <p>
          {locale === "ar" ? "السائق" : "Driver"}: {active.driverName ?? "—"} ·{" "}
          {active.driverPhone ?? ""}
        </p>
        <p key={statusRevision}>
          <span className="animate-live-badge inline-block">
            {locale === "ar" ? "حالة التوصيل" : "Delivery status"}:{" "}
            {DELIVERY_STATUS_LABELS[active.status as DeliveryStatus][
              locale === "ar" ? "ar" : "en"
            ]}
          </span>
        </p>
        {active.deliveredAt && (
          <p className="text-ink-muted">
            {locale === "ar" ? "تم التسليم" : "Delivered"}:{" "}
            {new Date(active.deliveredAt).toLocaleString(
              locale === "ar" ? "ar-SA" : "en-SA"
            )}
          </p>
        )}
        {initialDelivery?.proofImageUrl && (
          <div className="space-y-1">
            <p className="font-semibold">
              {locale === "ar" ? "إثبات التسليم" : "Delivery proof"}
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={initialDelivery.proofImageUrl}
              alt="Delivery proof"
              className="max-h-48 w-full rounded-panel object-cover"
            />
          </div>
        )}
      </CardContent>
    </Card>
  );
}
