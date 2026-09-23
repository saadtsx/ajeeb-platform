"use client";

import { useEffect, useRef, useState } from "react";
import type { ActiveCategory } from "@/server/queries/categories";

export function MerchantCategoryMultiSelect({
  locale,
  categories,
  selectedIds,
  onChange,
}: {
  locale: string;
  categories: ActiveCategory[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}) {
  const ar = locale === "ar";
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedSet = new Set(selectedIds);
  const available = categories.filter((c) => !selectedSet.has(c.id));

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: MouseEvent) {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function remove(id: string) {
    onChange(selectedIds.filter((value) => value !== id));
  }

  function add(id: string) {
    if (!id || selectedSet.has(id)) return;
    onChange([...selectedIds, id]);
    setOpen(false);
  }

  function labelFor(id: string) {
    const match = categories.find((c) => c.id === id);
    if (!match) return id;
    return ar ? match.name_ar : match.name_en;
  }

  return (
    <div className="block">
      <span className="mb-1 block text-xs font-bold text-ink">
        {ar ? "فئات المتجر" : "Store categories"}
      </span>
      <div
        ref={containerRef}
        className="relative min-h-[46px] rounded-xl border border-line bg-surface-page px-2 py-2"
      >
        <div className="flex flex-wrap items-center gap-2">
          {selectedIds.map((id) => (
            <span
              key={id}
              className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2 py-1 text-sm text-ink"
            >
              <button
                type="button"
                onClick={() => remove(id)}
                className="text-base leading-none text-ink-muted hover:text-ink"
                aria-label={ar ? "إزالة الفئة" : "Remove category"}
              >
                ×
              </button>
              <span>{labelFor(id)}</span>
            </span>
          ))}

          {available.length > 0 && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpen((value) => !value)}
                className="rounded-lg border border-dashed border-line px-3 py-1 text-sm font-semibold text-brand hover:bg-brand-light/30"
              >
                {selectedIds.length
                  ? ar
                    ? "+ إضافة فئة"
                    : "+ Add category"
                  : ar
                    ? "اختر الفئات"
                    : "Select categories"}
              </button>

              {open && (
                <div className="absolute z-30 mt-1 max-h-60 w-56 overflow-auto rounded-xl border border-line bg-surface p-1 shadow-card">
                  {available.map((category) => (
                    <button
                      key={category.id}
                      type="button"
                      onClick={() => add(category.id)}
                      className="block w-full rounded-lg px-3 py-2 text-start text-sm hover:bg-surface-page"
                    >
                      {ar ? category.name_ar : category.name_en}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {selectedIds.length === 0 && (
          <p className="mt-1 text-xs text-ink-muted">
            {ar
              ? "اختر فئة واحدة أو أكثر. سيظهر متجرك عند تصفح العملاء لهذه الفئات."
              : "Select one or more categories. Your store will appear when customers browse those categories."}
          </p>
        )}
      </div>

      {selectedIds.map((id) => (
        <input key={id} type="hidden" name="categoryIds" value={id} />
      ))}
    </div>
  );
}
