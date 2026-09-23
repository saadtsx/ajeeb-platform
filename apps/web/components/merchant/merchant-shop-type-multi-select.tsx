"use client";

import { useEffect, useRef, useState } from "react";
import type { ActiveShopType } from "@/server/queries/shop-types";

export function MerchantShopTypeMultiSelect({
  locale,
  shopTypes,
  selectedIds,
  onChange,
}: {
  locale: string;
  shopTypes: ActiveShopType[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}) {
  const ar = locale === "ar";
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedSet = new Set(selectedIds);
  const available = shopTypes.filter((type) => !selectedSet.has(type.id));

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
    const match = shopTypes.find((type) => type.id === id);
    if (!match) return id;
    return ar ? match.name_ar : match.name_en;
  }

  return (
    <div className="block">
      <span className="mb-1 block text-xs font-bold text-ink">
        {ar ? "نوع المتجر / المنتجات" : "Type of shop / products you sell"}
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
                aria-label={ar ? "إزالة النوع" : "Remove shop type"}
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
                    ? "+ إضافة نوع"
                    : "+ Add type"
                  : ar
                    ? "اختر الأنواع"
                    : "Select shop types"}
              </button>

              {open && (
                <div className="absolute z-30 mt-1 max-h-60 w-64 overflow-auto rounded-xl border border-line bg-surface p-1 shadow-card">
                  {available.map((shopType) => (
                    <button
                      key={shopType.id}
                      type="button"
                      onClick={() => add(shopType.id)}
                      className="block w-full rounded-lg px-3 py-2 text-start text-sm hover:bg-surface-page"
                    >
                      {ar ? shopType.name_ar : shopType.name_en}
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
              ? "اختر نوعاً واحداً أو أكثر. سيظهر متجرك عندما يختار العملاء هذا النوع."
              : "Select one or more shop types. Your store will appear when customers browse that type."}
          </p>
        )}
      </div>

      {selectedIds.map((id) => (
        <input key={id} type="hidden" name="shopTypeIds" value={id} />
      ))}
    </div>
  );
}
