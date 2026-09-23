"use client";

import { useState } from "react";
import Link from "next/link";
import { submitProductReviewAction } from "@/server/actions/product-reviews";
import type { ProductReviewRow } from "@/server/queries/product-reviews";

export function ProductReviewsPanel({
  locale,
  merchantId,
  productId,
  productMasterId,
  signedIn,
  reviews,
}: {
  locale: string;
  merchantId: string;
  productId: string;
  productMasterId: string | null;
  signedIn: boolean;
  reviews: ProductReviewRow[];
}) {
  const ar = locale === "ar";
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setPending(true);
    const result = await submitProductReviewAction(locale, new FormData(e.currentTarget));
    setPending(false);
    if (result.error) setError(result.error);
    if (result.success) setSuccess(result.success);
  }

  const avg =
    reviews.length > 0
      ? reviews.reduce((sum, row) => sum + row.rating, 0) / reviews.length
      : 0;

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-extrabold text-ajeeb-text">
          {ar ? "تقييمات العملاء" : "Customer reviews"}
        </h2>
        <p className="mt-1 text-sm font-medium text-ajeeb-muted">
          {reviews.length
            ? ar
              ? `${avg.toFixed(1)} من 5 · ${reviews.length} تقييم`
              : `${avg.toFixed(1)} out of 5 · ${reviews.length} review${reviews.length === 1 ? "" : "s"}`
            : ar
              ? "لا توجد تقييمات بعد."
              : "No reviews yet."}
        </p>
      </div>

      {productMasterId ? (
        signedIn ? (
          <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl bg-ajeeb-lavender/40 p-4">
            <input type="hidden" name="productMasterId" value={productMasterId} />
            <input type="hidden" name="merchantId" value={merchantId} />
            <input type="hidden" name="productId" value={productId} />
            <label className="block text-xs font-bold text-ajeeb-text">
              {ar ? "تقييمك" : "Your rating"}
              <select
                name="rating"
                required
                defaultValue="5"
                className="mt-1 w-full rounded-xl border border-ajeeb-border bg-white px-3 py-2 text-sm"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-bold text-ajeeb-text">
              {ar ? "تعليقك" : "Your comment"}
              <textarea
                name="comment"
                required
                minLength={3}
                maxLength={1000}
                rows={3}
                className="mt-1 w-full rounded-xl border border-ajeeb-border bg-white px-3 py-2 text-sm"
              />
            </label>
            {error && <p className="text-xs font-semibold text-red-700">{error}</p>}
            {success && <p className="text-xs font-semibold text-green-800">{success}</p>}
            <button
              type="submit"
              disabled={pending}
              className="rounded-xl bg-ajeeb px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
            >
              {pending ? (ar ? "جاري الحفظ…" : "Saving…") : ar ? "إرسال التقييم" : "Submit review"}
            </button>
          </form>
        ) : (
          <p className="text-sm font-medium text-ajeeb-muted">
            <Link href={`/${locale}/auth/login`} className="font-bold text-ajeeb hover:underline">
              {ar ? "سجّل الدخول" : "Sign in"}
            </Link>{" "}
            {ar ? "لكتابة تقييم أصلي عن هذا المنتج." : "to write an original review of this product."}
          </p>
        )
      ) : null}

      <ul className="space-y-3">
        {reviews.map((review) => (
          <li key={review.id} className="rounded-2xl border border-ajeeb-border/70 bg-white p-4">
            <p className="text-sm font-extrabold text-ajeeb-text">{review.customerName}</p>
            <p className="mt-0.5 text-xs font-bold text-ajeeb">
              {"★".repeat(review.rating)}
              {"☆".repeat(5 - review.rating)}
            </p>
            <p className="mt-2 text-sm text-ajeeb-text">{review.comment}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
