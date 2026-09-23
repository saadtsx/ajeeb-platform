"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ErrorBanner } from "@/components/shared/error-banner";
import { setDriverAvailabilityAction } from "@/server/actions/driver-shifts";
import type { OnlineReason } from "@/lib/time/saudi";
import {
  OFFLINE_REASON_PRESETS,
  formatOfflineReason,
} from "@/lib/drivers/status";

export function DriverAvailabilityToggle({
  locale,
  online,
  reason,
  isAvailable,
  unavailableReason,
}: {
  locale: string;
  online: boolean;
  reason: OnlineReason;
  isAvailable: boolean;
  unavailableReason: string | null;
}) {
  const isAr = locale === "ar";
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);

  async function toggle(next: boolean, reasonArg?: string | null) {
    setLoading(true);
    setError(null);
    const result = await setDriverAvailabilityAction(locale, next, reasonArg);
    setLoading(false);
    if (result?.error) {
      setError(result.error);
      return;
    }
    setPicking(false);
    router.refresh();
  }

  const offlineReasonText = formatOfflineReason(unavailableReason, isAr);

  const reasonText: Record<OnlineReason, string> = {
    in_shift: isAr ? "ضمن ورديتك" : "Inside your shift",
    no_schedule: isAr
      ? "لا توجد وردية — متاح طوال اليوم"
      : "No shift set — available all day",
    off_shift: isAr ? "خارج ساعات ورديتك" : "Outside your shift hours",
    manual_off:
      offlineReasonText ??
      (isAr ? "لقد جعلت نفسك غير متصل" : "You switched yourself offline"),
  };

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-bold">{isAr ? "حالتي" : "My status"}</p>
            <p className="text-xs text-ink-muted">{reasonText[reason]}</p>
          </div>
          <Badge variant={online ? "success" : "muted"}>
            <span
              className={`me-1 inline-block h-1.5 w-1.5 rounded-full ${
                online ? "bg-status-ok" : "bg-ink-muted"
              }`}
              aria-hidden="true"
            />
            {online
              ? isAr
                ? "متصل"
                : "Online"
              : isAr
                ? "غير متصل"
                : "Offline"}
          </Badge>
        </div>

        {isAvailable ? (
          picking ? (
            <div className="space-y-2 rounded-panel border border-line bg-surface-alt p-3">
              <p className="text-xs font-bold text-ink-muted">
                {isAr ? "سبب عدم الاتصال؟" : "Why are you going offline?"}
              </p>
              <div className="flex flex-col gap-2">
                {OFFLINE_REASON_PRESETS.map((p) => (
                  <Button
                    key={p.key}
                    variant="secondary"
                    fullWidth
                    disabled={loading}
                    onClick={() => toggle(false, p.key)}
                  >
                    {isAr ? p.ar : p.en}
                  </Button>
                ))}
              </div>
              <Button
                variant="ghost"
                fullWidth
                disabled={loading}
                onClick={() => setPicking(false)}
              >
                {isAr ? "إلغاء" : "Cancel"}
              </Button>
            </div>
          ) : (
            <Button
              fullWidth
              variant="secondary"
              disabled={loading}
              onClick={() => setPicking(true)}
            >
              {isAr ? "إيقاف مؤقت" : "Go offline"}
            </Button>
          )
        ) : (
          <Button fullWidth disabled={loading} onClick={() => toggle(true)}>
            {loading
              ? isAr
                ? "جاري…"
                : "Working…"
              : isAr
                ? "العودة للاتصال"
                : "Go back online"}
          </Button>
        )}

        <p className="text-xs text-ink-muted">
          {isAr
            ? "الإيقاف المؤقت يجعلك غير متصل فوراً ويُظهر سببك للتاجر. في اليوم التالي (بتوقيت السعودية) تُعاد حالتك تلقائياً حسب ورديتك إن نسيت العودة للاتصال. لتمديد وقت العمل، عدّل وردياتك بالأسفل."
            : "Going offline hides you immediately and shows your reason to the store. At the next Saudi day, your status resets to follow your shift if you forget to come back online. To work overtime, edit your shifts below."}
        </p>

        {error && <ErrorBanner message={error} />}
      </CardContent>
    </Card>
  );
}
