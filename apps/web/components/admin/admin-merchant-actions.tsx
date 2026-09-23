"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { reviewMerchantAction } from "@/server/actions/admin-merchants";
import {
  buildVisibilitySoftConfirmMessage,
  type CustomerVisibilityInput,
} from "@/lib/merchants/customer-visibility-readiness";

export function AdminMerchantActions({
  locale,
  merchantId,
  status,
  visibilityInput,
}: {
  locale: string;
  merchantId: string;
  status: string;
  visibilityInput: CustomerVisibilityInput;
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function block() {
    setError(null);
    startTransition(async () => {
      const result = await reviewMerchantAction(locale, merchantId, "suspended");
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  function unblock() {
    const warning = buildVisibilitySoftConfirmMessage(
      locale,
      "approve",
      visibilityInput
    );
    if (warning && !window.confirm(warning)) return;

    setError(null);
    startTransition(async () => {
      const result = await reviewMerchantAction(locale, merchantId, "active");
      if (result.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  }

  const accepted = status === "active" || status === "suspended";

  return (
    <div className="flex flex-wrap gap-2">
      {!accepted && (
        <Link
          href={`/${locale}/admin/merchants/${merchantId}`}
          className="inline-flex h-9 items-center rounded-xl border border-line bg-lavender-menu px-3 text-sm font-bold text-brand hover:bg-brand hover:text-white"
        >
          {ar ? "مراجعة" : "Review"}
        </Link>
      )}
      {status === "active" && (
        <Button
          size="sm"
          variant="secondary"
          disabled={isPending}
          onClick={block}
        >
          {ar ? "حظر" : "Block"}
        </Button>
      )}
      {status === "suspended" && (
        <Button size="sm" disabled={isPending} onClick={unblock}>
          {ar ? "نشط" : "Active"}
        </Button>
      )}
      {error && (
        <p className="text-xs font-semibold text-red-700">{error}</p>
      )}
    </div>
  );
}
