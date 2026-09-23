"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { updateMerchantRadiusAction } from "@/server/actions/merchant-settings";

const RADIUS_OPTIONS = [5, 10, 15, 20];

export function RadiusForm({
  locale,
  currentRadiusKm,
}: {
  locale: string;
  currentRadiusKm: number;
}) {
  const ar = locale === "ar";
  const [radius, setRadius] = useState(currentRadiusKm);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const result = await updateMerchantRadiusAction(locale, radius);
      setMessage(
        result.error
          ? result.error
          : ar
            ? "تم تحديث نطاق الخدمة."
            : "Service radius updated."
      );
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 sm:grid-cols-4">
        {RADIUS_OPTIONS.map((km) => (
          <button
            key={km}
            type="button"
            onClick={() => setRadius(km)}
            className={`rounded-[20px] border p-4 text-center transition-colors ${
              radius === km
                ? "border-brand bg-brand-light text-brand"
                : "border-line bg-surface hover:bg-surface-alt"
            }`}
          >
            <p className="text-2xl font-bold">{km}</p>
            <p className="text-xs text-ink-muted">{ar ? "كم" : "km"}</p>
          </button>
        ))}
      </div>
      <div className="rounded-[20px] border border-brand/20 bg-brand-light/30 p-6 text-center">
        <p className="text-sm text-ink-muted">
          {ar ? "النطاق الحالي" : "Current radius"}
        </p>
        <p className="mt-1 text-4xl font-bold text-brand">
          {radius} {ar ? "كم" : "km"}
        </p>
      </div>
      {message && (
        <p className="text-sm text-ink-muted">{message}</p>
      )}
      <Button type="submit" disabled={isPending || radius === currentRadiusKm}>
        {ar ? "حفظ النطاق" : "Save radius"}
      </Button>
    </form>
  );
}
