"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function DownloadMasterListPanel({
  locale,
  businessName,
}: {
  locale: string;
  businessName: string;
}) {
  const ar = locale === "ar";
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleDownload() {
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/merchant/product-master-list", {
        method: "GET",
        credentials: "same-origin",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        setError(
          body?.error ||
            (ar
              ? "تعذر تنزيل قائمة المنتجات الرئيسية."
              : "Could not download the master product list.")
        );
        return;
      }

      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const utfMatch = disposition.match(/filename\*=UTF-8''([^;]+)/i);
      const plainMatch = disposition.match(/filename="([^"]+)"/i);
      const filename = utfMatch?.[1]
        ? decodeURIComponent(utfMatch[1])
        : plainMatch?.[1] || "ajeeb products list.xlsx";

      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError(
        ar
          ? "تعذر تنزيل قائمة المنتجات الرئيسية."
          : "Could not download the master product list."
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-3 rounded-[20px] border border-line bg-surface p-4 shadow-card md:p-6">
      <div>
        <h2 className="text-sm font-bold text-ink">
          {ar ? "تنزيل القائمة الرئيسية" : "Download master list"}
        </h2>
        <p className="mt-1 text-xs text-ink-muted">
          {ar
            ? `هذه القائمة المشتركة من كتالوج المنتجات الرئيسي (كل ما رفعه التجار سابقاً). عمود السعر يعرض متوسط سعر المنتج عبر كل التجار. اسم الملف: ajeeb ${businessName.toLowerCase()} products list.xlsx`
            : `This is the shared product master catalog (cumulative products uploaded by all merchants). Product Price shows the mean price across all merchants. File name: ajeeb ${businessName.toLowerCase()} products list.xlsx`}
        </p>
      </div>

      {error && <p className="text-sm font-semibold text-red-700">{error}</p>}

      <Button type="button" onClick={handleDownload} disabled={pending}>
        {pending
          ? ar
            ? "جاري التنزيل…"
            : "Downloading…"
          : ar
            ? "تنزيل Excel"
            : "Download Excel"}
      </Button>
    </div>
  );
}
