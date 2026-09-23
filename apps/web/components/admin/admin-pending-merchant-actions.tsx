"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { reviewMerchantAction, updateMerchantStatusAction } from "@/server/actions/admin-merchants";

export function AdminPendingMerchantActions({
  locale,
  merchantId,
}: {
  locale: string;
  merchantId: string;
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const [localStatus, setLocalStatus] = useState<"pending" | "active" | "rejected" | "suspended">(
    "pending"
  );
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function act(status: "active" | "rejected" | "suspended") {
    setError(null);
    if (status !== "active") {
      setSuccessMessage(null);
    }
    startTransition(async () => {
      const result =
        status === "rejected"
          ? await reviewMerchantAction(
              locale,
              merchantId,
              "rejected",
              ar ? "مرفوض من قائمة الانتظار" : "Rejected from pending queue"
            )
          : await updateMerchantStatusAction(locale, merchantId, status);
      if (result.error) {
        setError(result.error);
        return;
      }
      setLocalStatus(status);
      if (status === "active") {
        setSuccessMessage(ar ? "تم اعتماد التاجر" : "Merchant approved");
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap justify-end gap-2">
        {localStatus === "pending" && (
          <>
            <Button size="sm" disabled={isPending} onClick={() => act("active")}>
              {ar ? "اعتماد" : "Approve"}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={isPending}
              onClick={() => act("rejected")}
            >
              {ar ? "رفض" : "Reject"}
            </Button>
          </>
        )}
        {localStatus === "active" && (
          <Button
            size="sm"
            variant="secondary"
            disabled={isPending}
            onClick={() => act("suspended")}
          >
            {ar ? "حظر" : "Block"}
          </Button>
        )}
        {localStatus === "suspended" && (
          <Button size="sm" disabled={isPending} onClick={() => act("active")}>
            {ar ? "نشط" : "Active"}
          </Button>
        )}
      </div>
      {successMessage && (
        <p className="rounded-lg bg-green-50 px-3 py-2 text-xs font-semibold text-green-800">
          {successMessage}
        </p>
      )}
      {error && <p className="text-xs font-semibold text-red-700">{error}</p>}
    </div>
  );
}
