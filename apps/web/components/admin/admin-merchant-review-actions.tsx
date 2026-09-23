"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { reviewMerchantAction } from "@/server/actions/admin-merchants";

export function AdminMerchantReviewActions({
  locale,
  merchantId,
  status,
}: {
  locale: string;
  merchantId: string;
  status: string;
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const [localStatus, setLocalStatus] = useState(status);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setLocalStatus(status);
  }, [status]);

  function run(next: "active" | "rejected" | "suspended") {
    setError(null);
    setSuccessMessage(null);
    startTransition(async () => {
      const result = await reviewMerchantAction(
        locale,
        merchantId,
        next,
        reason
      );
      if (result.error) {
        setError(result.error);
        return;
      }
      setLocalStatus(next);
      if (next === "active") {
        setSuccessMessage(ar ? "تم اعتماد التاجر" : "Merchant approved");
      }
      router.refresh();
    });
  }

  return (
    <div className="space-y-3 rounded-[20px] border border-line bg-surface p-4">
      <h2 className="text-sm font-bold text-ink">
        {ar ? "قرار المراجعة" : "Review decision"}
      </h2>
      <label className="block">
        <span className="mb-1 block text-xs font-bold text-ink">
          {ar ? "السبب (مطلوب عند الرفض)" : "Reason (required to reject)"}
        </span>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={4}
          placeholder={
            ar
              ? "مثال: صورة الإقامة غير واضحة. ارفع صورة أوضح."
              : "e.g. Iqama image is unclear. Please upload a clearer copy."
          }
          className="w-full rounded-xl border border-line bg-surface-page px-3 py-2 text-sm"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        {localStatus !== "active" && (
          <Button size="sm" disabled={isPending} onClick={() => run("active")}>
            {ar ? "اعتماد" : "Approve"}
          </Button>
        )}
        {localStatus !== "rejected" && localStatus !== "active" && (
          <Button
            size="sm"
            variant="danger"
            disabled={isPending}
            onClick={() => run("rejected")}
          >
            {ar ? "رفض" : "Reject"}
          </Button>
        )}
        {localStatus === "active" && (
          <Button
            size="sm"
            variant="secondary"
            disabled={isPending}
            onClick={() => run("suspended")}
          >
            {ar ? "حظر" : "Block"}
          </Button>
        )}
        {localStatus === "suspended" && (
          <Button size="sm" disabled={isPending} onClick={() => run("active")}>
            {ar ? "نشط" : "Active"}
          </Button>
        )}
      </div>
      {successMessage && (
        <p className="rounded-lg bg-green-50 px-3 py-2 text-xs font-semibold text-green-800">
          {successMessage}
        </p>
      )}
      {error && (
        <p className="text-xs font-semibold text-red-700">{error}</p>
      )}
    </div>
  );
}
