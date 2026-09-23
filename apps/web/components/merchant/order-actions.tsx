"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  cancelMerchantOrderAction,
  updateOrderStatusAction,
} from "@/server/actions/orders";
import { ErrorBanner } from "@/components/shared/error-banner";
import { SuccessBanner } from "@/components/shared/success-banner";
import {
  MERCHANT_CANCEL_OTHER_KEY,
  MERCHANT_ORDER_CANCEL_REASONS,
} from "@/lib/orders/merchant-cancel-reasons";
import {
  canMerchantCancelOrder,
  merchantNextActions,
  type OrderStatus,
} from "@/lib/orders/statuses";
import {
  readyForPickupBlockMessage,
  type ReadyForPickupBlockReason,
} from "@/lib/orders/collaboration";

const ACTION_LABELS: Record<string, { ar: string; en: string }> = {
  accepted: { ar: "قبول", en: "Accept" },
  rejected: { ar: "رفض", en: "Reject" },
  preparing: { ar: "قيد التحضير", en: "Preparing" },
  ready_for_pickup: { ar: "جاهز للاستلام", en: "Ready for pickup" },
};

type ReasonMode = "reject" | "cancel" | null;

export function MerchantOrderActions({
  locale,
  orderId,
  currentStatus,
  onStatusUpdated,
  readyForPickupBlocked = false,
  readyForPickupBlockReason,
}: {
  locale: string;
  orderId: string;
  currentStatus: string;
  onStatusUpdated?: (status: OrderStatus) => void;
  readyForPickupBlocked?: boolean;
  readyForPickupBlockReason?: ReadyForPickupBlockReason;
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [reasonMode, setReasonMode] = useState<ReasonMode>(null);
  const [reasonKey, setReasonKey] = useState("");
  const [customReason, setCustomReason] = useState("");

  const actions = merchantNextActions(currentStatus);
  const canCancel = canMerchantCancelOrder(currentStatus);
  const showOther = reasonKey === MERCHANT_CANCEL_OTHER_KEY;

  function resetReasonForm() {
    setReasonMode(null);
    setReasonKey("");
    setCustomReason("");
  }

  async function update(status: OrderStatus, note?: string) {
    setLoading(status);
    setError(null);
    setSuccess(null);
    const result = await updateOrderStatusAction(
      locale,
      orderId,
      status,
      note
    );
    if (result?.error) {
      setError(result.error);
    } else {
      const label = ACTION_LABELS[status];
      setSuccess(
        ar
          ? `تم تحديث الحالة: ${label?.ar ?? status}`
          : `Status updated: ${label?.en ?? status}`
      );
      resetReasonForm();
      onStatusUpdated?.(status);
      if (!onStatusUpdated) router.refresh();
    }
    setLoading(null);
  }

  async function confirmReasonAction() {
    if (!reasonKey) {
      setError(ar ? "يرجى اختيار سبب." : "Please choose a reason.");
      return;
    }
    if (showOther && customReason.trim().length < 3) {
      setError(
        ar
          ? "يرجى كتابة السبب (3 أحرف على الأقل)."
          : "Please enter a reason (at least 3 characters)."
      );
      return;
    }

    if (reasonMode === "reject") {
      const preset = MERCHANT_ORDER_CANCEL_REASONS.find(
        (r) => r.key === reasonKey
      );
      const note =
        reasonKey === MERCHANT_CANCEL_OTHER_KEY
          ? customReason.trim()
          : ar
            ? preset?.ar
            : preset?.en;
      await update("rejected", note);
      return;
    }

    if (reasonMode === "cancel") {
      setLoading("cancelled");
      setError(null);
      setSuccess(null);
      const result = await cancelMerchantOrderAction(
        locale,
        orderId,
        reasonKey,
        customReason
      );
      if (result?.error) {
        setError(result.error);
      } else {
        setSuccess(ar ? "تم إلغاء الطلب" : "Order cancelled");
        resetReasonForm();
        onStatusUpdated?.("cancelled");
        if (!onStatusUpdated) router.refresh();
      }
      setLoading(null);
    }
  }

  if (actions.length === 0 && !canCancel) return null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {actions.map((status) => {
          const label = ACTION_LABELS[status];
          const needsReason = status === "rejected";
          const pickupBlocked =
            status === "ready_for_pickup" && readyForPickupBlocked;
          return (
            <Button
              key={status}
              size="sm"
              variant={status === "rejected" ? "danger" : "secondary"}
              disabled={loading !== null || pickupBlocked}
              title={
                pickupBlocked && readyForPickupBlockReason
                  ? readyForPickupBlockMessage(readyForPickupBlockReason, locale)
                  : undefined
              }
              onClick={() => {
                if (needsReason) {
                  setError(null);
                  setSuccess(null);
                  setReasonMode("reject");
                  setReasonKey("");
                  setCustomReason("");
                  return;
                }
                void update(status);
              }}
            >
              {loading === status
                ? ar
                  ? "جاري التحديث…"
                  : "Updating…"
                : ar
                  ? (label?.ar ?? status)
                  : (label?.en ?? status)}
            </Button>
          );
        })}

        {canCancel && (
          <Button
            size="sm"
            variant="danger"
            disabled={loading !== null}
            onClick={() => {
              setError(null);
              setSuccess(null);
              setReasonMode("cancel");
              setReasonKey("");
              setCustomReason("");
            }}
          >
            {loading === "cancelled"
              ? ar
                ? "جاري الإلغاء…"
                : "Cancelling…"
              : ar
                ? "إلغاء الطلب"
                : "Cancel order"}
          </Button>
        )}
      </div>

      {reasonMode && (
        <div className="space-y-3 rounded-panel border border-line bg-surface-alt p-3">
          <p className="text-sm font-bold text-ink">
            {reasonMode === "reject"
              ? ar
                ? "سبب الرفض"
                : "Rejection reason"
              : ar
                ? "سبب الإلغاء"
                : "Cancellation reason"}
          </p>
          <div className="space-y-2">
            {MERCHANT_ORDER_CANCEL_REASONS.map((reason) => (
              <label
                key={reason.key}
                className="flex cursor-pointer items-center gap-2 text-sm font-medium text-ink"
              >
                <input
                  type="radio"
                  name="merchant-order-reason"
                  value={reason.key}
                  checked={reasonKey === reason.key}
                  onChange={() => setReasonKey(reason.key)}
                  className="h-4 w-4 accent-brand"
                />
                {ar ? reason.ar : reason.en}
              </label>
            ))}
          </div>
          {showOther && (
            <textarea
              rows={3}
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              placeholder={
                ar ? "اكتب السبب هنا…" : "Type the reason here…"
              }
              className="w-full rounded-panel border border-line bg-white px-3 py-2 text-sm outline-none focus:border-brand"
            />
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="danger"
              disabled={loading !== null}
              onClick={() => void confirmReasonAction()}
            >
              {loading
                ? ar
                  ? "جاري التأكيد…"
                  : "Confirming…"
                : reasonMode === "reject"
                  ? ar
                    ? "تأكيد الرفض"
                    : "Confirm reject"
                  : ar
                    ? "تأكيد الإلغاء"
                    : "Confirm cancel"}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={loading !== null}
              onClick={resetReasonForm}
            >
              {ar ? "رجوع" : "Back"}
            </Button>
          </div>
        </div>
      )}

      {readyForPickupBlocked &&
        currentStatus === "preparing" &&
        readyForPickupBlockReason && (
          <p className="rounded-panel border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
            {readyForPickupBlockMessage(readyForPickupBlockReason, locale)}
          </p>
        )}

      {success && <SuccessBanner message={success} />}
      {error && <ErrorBanner message={error} />}
    </div>
  );
}
