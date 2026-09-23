"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { updateMerchantSubscriptionAction } from "@/server/actions/admin-subscriptions";
import {
  buildVisibilitySoftConfirmMessage,
  type CustomerVisibilityInput,
} from "@/lib/merchants/customer-visibility-readiness";

export function AdminMerchantSubscriptionActions({
  locale,
  merchantId,
  merchantStatus,
  isSubscriptionActive,
  visibilityInput,
}: {
  locale: string;
  merchantId: string;
  merchantStatus: string;
  isSubscriptionActive: boolean;
  visibilityInput: CustomerVisibilityInput;
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const accepted =
    merchantStatus === "active" || merchantStatus === "suspended";
  const activationBlocked =
    merchantStatus === "suspended" || merchantStatus === "rejected";

  function runUpdate(active: boolean, confirmActiveOrders = false) {
    if (active) {
      const warning = buildVisibilitySoftConfirmMessage(
        locale,
        "subscribe",
        visibilityInput
      );
      if (warning && !window.confirm(warning)) return;
    }

    setError(null);
    startTransition(async () => {
      const result = await updateMerchantSubscriptionAction(
        locale,
        merchantId,
        active,
        confirmActiveOrders ? { confirmActiveOrders: true } : undefined
      );

      if (result.needsConfirmation) {
        const count = result.activeOrderCount ?? 0;
        const message = ar
          ? `هذا المتجر لديه ${count} طلب/طلبات نشطة. هل تريد إلغاء تفعيل الاشتراك؟`
          : `This merchant has ${count} active order(s). Deactivate subscription anyway?`;
        if (window.confirm(message)) {
          const confirmed = await updateMerchantSubscriptionAction(
            locale,
            merchantId,
            false,
            { confirmActiveOrders: true }
          );
          if (confirmed.error) {
            setError(confirmed.error);
            return;
          }
          router.refresh();
        }
        return;
      }

      if (result.error) {
        setError(result.error);
        return;
      }

      router.refresh();
    });
  }

  if (accepted) {
    return <span className="text-xs text-ink-muted">—</span>;
  }

  return (
    <div className="space-y-2">
      <Badge variant={isSubscriptionActive ? "success" : "muted"}>
        {isSubscriptionActive
          ? ar
            ? "الاشتراك مفعّل"
            : "Subscription active"
          : ar
            ? "الاشتراك غير مفعّل"
            : "Subscription inactive"}
      </Badge>

      {merchantStatus === "pending" && (
        <p className="text-[10px] text-ink-muted">
          {ar
            ? "اعتماد المتجر مطلوب أيضاً لاستقبال الطلبات."
            : "Store approval is also required for checkout."}
        </p>
      )}

      {!accepted && (
        <div className="flex flex-wrap gap-2">
          {!isSubscriptionActive && (
            <Button
              size="sm"
              disabled={isPending || activationBlocked}
              onClick={() => runUpdate(true)}
            >
              {ar ? "تفعيل الاشتراك" : "Activate subscription"}
            </Button>
          )}
          {isSubscriptionActive && (
            <Button
              size="sm"
              variant="secondary"
              disabled={isPending}
              onClick={() => runUpdate(false)}
            >
              {ar ? "إلغاء تفعيل الاشتراك" : "Deactivate subscription"}
            </Button>
          )}
        </div>
      )}

      {error && (
        <p className="text-xs font-semibold text-red-700">{error}</p>
      )}
    </div>
  );
}
