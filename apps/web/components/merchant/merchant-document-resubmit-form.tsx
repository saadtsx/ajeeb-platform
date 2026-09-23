"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import {
  MerchantDocumentUploadFields,
  MerchantStorePhotoUploadFields,
} from "@/components/merchant/merchant-document-upload-fields";
import { resubmitMerchantDocumentsAction } from "@/server/actions/merchant-onboarding";

export function MerchantDocumentResubmitForm({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await resubmitMerchantDocumentsAction(locale, formData);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      encType="multipart/form-data"
      className="space-y-4"
    >
      <MerchantDocumentUploadFields locale={locale} />
      <MerchantStorePhotoUploadFields locale={locale} />
      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
          {error}
        </p>
      )}
      <Button type="submit" disabled={isPending} className="w-full">
        {isPending
          ? ar
            ? "جاري الإرسال…"
            : "Submitting…"
          : ar
            ? "إعادة رفع المستندات"
            : "Resubmit documents"}
      </Button>
    </form>
  );
}
