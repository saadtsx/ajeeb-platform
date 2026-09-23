"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { importProductCatalogAction } from "@/server/actions/catalog-upload";

const inputCls =
  "w-full rounded-xl border border-line bg-surface-page px-3 py-2 text-sm";

export function UploadProductsPanel({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const router = useRouter();
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [importErr, setImportErr] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleImport(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setImportErr(null);
    setImportMsg(null);
    const form = e.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const result = await importProductCatalogAction(locale, formData);
      if (result.error) {
        setImportErr(result.error);
        return;
      }
      setImportMsg(
        ar
          ? `تم حفظ ${result.imported ?? 0} منتجاً في الكتالوج و${result.merchantProducts ?? 0} منتجاً في متجرك.`
          : `Saved ${result.imported ?? 0} products to the master catalog and ${result.merchantProducts ?? 0} to your store.`
      );
      form.reset();
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={handleImport}
      className="space-y-3 rounded-[20px] border border-line bg-surface p-4 md:p-6"
      encType="multipart/form-data"
    >
      <div>
        <h2 className="text-sm font-bold text-ink">
          {ar ? "رفع قائمة المنتجات" : "Upload product list"}
        </h2>
        <p className="mt-1 text-xs text-ink-muted">
          {ar
            ? "ارفع ملف Excel/CSV مع الصور. تُحفظ الصور بصيغة WebP في الكتالوج العام وفي منتجات متجرك."
            : "Upload the Excel/CSV plus images. Images are stored as WebP on the master catalog and your store products."}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-ink">
            {ar ? "ملف Excel / CSV" : "Excel / CSV file"}
          </span>
          <input
            name="catalogFile"
            type="file"
            required
            accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
            className={inputCls}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold text-ink">
            {ar ? "صور المنتجات" : "Product images"}
          </span>
          <input
            name="images"
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/heic"
            className={inputCls}
          />
        </label>
      </div>

      {importErr && (
        <p className="text-sm font-semibold text-red-700">{importErr}</p>
      )}
      {importMsg && (
        <p className="text-sm font-semibold text-green-800">{importMsg}</p>
      )}

      <Button type="submit" disabled={isPending}>
        {isPending
          ? ar
            ? "جاري الرفع…"
            : "Uploading…"
          : ar
            ? "استيراد الكتالوج"
            : "Import catalog"}
      </Button>
    </form>
  );
}
