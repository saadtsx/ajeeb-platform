"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { createMerchantProductAction } from "@/server/actions/merchant-products";

const inputCls =
  "w-full rounded-xl border border-line bg-surface-page px-3 py-2 text-sm";
const labelCls = "mb-1 block text-xs font-bold text-ink";

export function AddProductForm({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await createMerchantProductAction(locale, formData);
      if (result.error) {
        setError(result.error);
        return;
      }
      setSuccess(ar ? "تمت إضافة المنتج." : "Product added.");
      e.currentTarget.reset();
      setOpen(false);
      router.refresh();
    });
  }

  if (!open) {
    return (
      <Button type="button" onClick={() => setOpen(true)}>
        {ar ? "+ إضافة منتج" : "+ Add product"}
      </Button>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-3 rounded-[20px] border border-line bg-surface p-4"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-ink">
          {ar ? "منتج جديد" : "New product"}
        </h2>
        <button
          type="button"
          className="text-sm text-ink-muted hover:text-ink"
          onClick={() => setOpen(false)}
        >
          {ar ? "إلغاء" : "Cancel"}
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className={labelCls}>{ar ? "الاسم (عربي)" : "Name (Arabic)"}</span>
          <input name="nameAr" required className={inputCls} />
        </label>
        <label className="block">
          <span className={labelCls}>{ar ? "الاسم (إنجليزي)" : "Name (English)"}</span>
          <input name="nameEn" required className={inputCls} />
        </label>
        <label className="block">
          <span className={labelCls}>{ar ? "السعر (ر.س)" : "Price (SAR)"}</span>
          <input name="priceSar" type="number" min={0} step="0.01" required className={inputCls} />
        </label>
        <label className="block">
          <span className={labelCls}>{ar ? "المخزون" : "Stock qty"}</span>
          <input name="stockQty" type="number" min={0} step={1} defaultValue={10} className={inputCls} />
        </label>
        <label className="block sm:col-span-2">
          <span className={labelCls}>{ar ? "الوحدة" : "Unit"}</span>
          <input name="unit" defaultValue="piece" className={inputCls} />
        </label>
      </div>
      {error && (
        <p className="text-sm font-semibold text-red-700">{error}</p>
      )}
      {success && (
        <p className="text-sm font-semibold text-green-800">{success}</p>
      )}
      <Button type="submit" disabled={isPending}>
        {isPending ? (ar ? "جاري الحفظ…" : "Saving…") : ar ? "إضافة" : "Add"}
      </Button>
    </form>
  );
}
