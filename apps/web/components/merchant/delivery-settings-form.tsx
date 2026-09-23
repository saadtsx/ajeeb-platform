"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { updateMerchantDeliverySettingsAction } from "@/server/actions/merchant-settings";

export function DeliverySettingsForm({
  locale,
  initial,
}: {
  locale: string;
  initial: {
    deliveryFeeSar: number;
    minOrderSar: number;
    freeDeliveryThresholdSar: number;
    avgDeliveryMinutes: number;
  };
}) {
  const ar = locale === "ar";
  const [values, setValues] = useState(initial);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const result = await updateMerchantDeliverySettingsAction(locale, values);
      setMessage(
        result.error
          ? result.error
          : ar
            ? "تم حفظ إعدادات التوصيل."
            : "Delivery settings saved."
      );
    });
  }

  const fields = [
    {
      key: "deliveryFeeSar" as const,
      label: ar ? "رسوم التوصيل (ر.س)" : "Delivery fee (SAR)",
    },
    {
      key: "minOrderSar" as const,
      label: ar ? "الحد الأدنى للطلب (ر.س)" : "Minimum order (SAR)",
    },
    {
      key: "freeDeliveryThresholdSar" as const,
      label: ar ? "حد التوصيل المجاني (ر.س)" : "Free delivery threshold (SAR)",
    },
    {
      key: "avgDeliveryMinutes" as const,
      label: ar ? "وقت التوصيل المتوقع (دقيقة)" : "Est. delivery time (min)",
    },
  ];

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((field) => (
          <label key={field.key} className="space-y-1">
            <span className="text-sm font-medium text-ink">{field.label}</span>
            <input
              type="number"
              min={0}
              step={field.key === "avgDeliveryMinutes" ? 1 : "0.01"}
              value={values[field.key]}
              onChange={(e) =>
                setValues((v) => ({
                  ...v,
                  [field.key]: Number(e.target.value),
                }))
              }
              className="w-full rounded-xl border border-line bg-surface-page px-3 py-2 text-sm"
            />
          </label>
        ))}
      </div>
      {message && <p className="text-sm text-ink-muted">{message}</p>}
      <Button type="submit" disabled={isPending}>
        {ar ? "حفظ الإعدادات" : "Save settings"}
      </Button>
    </form>
  );
}
