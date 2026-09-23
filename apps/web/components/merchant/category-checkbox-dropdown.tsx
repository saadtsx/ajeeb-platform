"use client";

import { useEffect, useRef, useState } from "react";
import type { ActiveCategory } from "@/server/queries/categories";

export function CategoryCheckboxDropdown({
  locale,
  categories,
  selectedIds,
  onChange,
  disabled,
}: {
  locale: string;
  categories: ActiveCategory[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}) {
  const ar = locale === "ar";
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selected = new Set(selectedIds);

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

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange([...next]);
  }

  const label = !selectedIds.length
    ? ar
      ? "كل الفئات"
      : "All categories"
    : selectedIds.length === 1
      ? categoryLabel(categories, selectedIds[0], ar)
      : ar
        ? `${selectedIds.length} فئات`
        : `${selectedIds.length} categories`;

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-line bg-surface-page px-3 py-2 text-sm disabled:opacity-60"
      >
        <span className="truncate">{label}</span>
        <span aria-hidden className="text-ink-muted">
          ▾
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-line bg-surface p-1 shadow-card"
        >
          <div className="flex items-center justify-between gap-2 border-b border-line px-2 py-1.5">
            <button
              type="button"
              className="text-xs font-semibold text-brand hover:underline"
              onClick={() => onChange(categories.map((c) => c.id))}
            >
              {ar ? "تحديد الكل" : "Select all"}
            </button>
            <button
              type="button"
              className="text-xs font-semibold text-ink-muted hover:underline"
              onClick={() => onChange([])}
            >
              {ar ? "مسح" : "Clear"}
            </button>
          </div>

          {categories.map((category) => {
            const checked = selected.has(category.id);
            return (
              <label
                key={category.id}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-surface-page"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggle(category.id)}
                  className="h-4 w-4 accent-brand"
                />
                <span className="truncate">
                  {ar ? category.name_ar : category.name_en}
                </span>
              </label>
            );
          })}
        </div>
      )}
    </div>
  );
}

function categoryLabel(
  categories: ActiveCategory[],
  id: string,
  ar: boolean
): string {
  const match = categories.find((c) => c.id === id);
  if (!match) return ar ? "فئة" : "Category";
  return ar ? match.name_ar : match.name_en;
}
