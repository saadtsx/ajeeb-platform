"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { uploadDeliveryProofAction } from "@/server/actions/deliveries";
import { ErrorBanner } from "@/components/shared/error-banner";
import { SuccessBanner } from "@/components/shared/success-banner";

export function DriverProofUpload({
  locale,
  orderId,
  existingProofUrl,
}: {
  locale: string;
  orderId: string;
  existingProofUrl?: string | null;
}) {
  const isAr = locale === "ar";
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const router = useRouter();
  const [preview, setPreview] = useState(existingProofUrl ?? null);
  const [uploaded, setUploaded] = useState(Boolean(existingProofUrl));
  const [reuploading, setReuploading] = useState(false);

  const showForm = !uploaded || reuploading;

  async function handleUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);
    const formData = new FormData(e.currentTarget);
    if (note) formData.set("note", note);
    const result = await uploadDeliveryProofAction(locale, orderId, formData);
    if (result?.error) {
      setError(result.error);
      setLoading(false);
      return;
    }
    setSuccess(
      isAr ? "تم رفع إثبات التسليم بنجاح." : "Delivery proof uploaded."
    );
    if (result.url) setPreview(result.url);
    setUploaded(true);
    setReuploading(false);
    router.refresh();
    setLoading(false);
  }

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <p className="font-bold">
          {isAr ? "إثبات التسليم" : "Delivery proof"}
        </p>

        {preview && (
          <div className="flex justify-center rounded-panel border border-line bg-surface-alt p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={preview}
              alt={isAr ? "إثبات التسليم" : "Delivery proof"}
              className="max-h-64 w-auto max-w-full rounded-panel object-contain"
            />
          </div>
        )}

        {showForm ? (
          <form onSubmit={handleUpload} className="space-y-3">
            <input
              type="file"
              name="proof"
              accept="image/jpeg,image/png,image/webp"
              className="w-full text-sm"
              required
            />
            <textarea
              className="w-full rounded-panel border border-line p-3 text-sm"
              rows={2}
              placeholder={isAr ? "ملاحظة (اختياري)" : "Note (optional)"}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <Button fullWidth size="lg" type="submit" disabled={loading}>
              {loading
                ? isAr
                  ? "جاري الرفع…"
                  : "Uploading…"
                : isAr
                  ? "رفع الصورة"
                  : "Upload proof"}
            </Button>
            {uploaded && reuploading && (
              <Button
                fullWidth
                size="lg"
                variant="ghost"
                type="button"
                disabled={loading}
                onClick={() => {
                  setReuploading(false);
                  setError(null);
                }}
              >
                {isAr ? "إلغاء" : "Cancel"}
              </Button>
            )}
          </form>
        ) : (
          <div className="space-y-2">
            <Button fullWidth size="lg" disabled>
              {isAr ? "تم رفع الإثبات" : "Proof uploaded"}
            </Button>
            <Button
              fullWidth
              size="lg"
              variant="secondary"
              type="button"
              onClick={() => {
                setReuploading(true);
                setSuccess(null);
                setError(null);
                setNote("");
              }}
            >
              {isAr ? "إعادة رفع الإثبات" : "Re-upload proof"}
            </Button>
          </div>
        )}

        {success && <SuccessBanner message={success} />}
        {error && <ErrorBanner message={error} />}
      </CardContent>
    </Card>
  );
}
