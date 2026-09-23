"use client";

import { memo, useCallback, useEffect, useRef, useState } from "react";
import { CategoryCheckboxDropdown } from "@/components/merchant/category-checkbox-dropdown";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { DEFAULT_MASTER_STOCK_QTY } from "@/lib/products/master-catalog";
import type { ActiveCategory } from "@/server/queries/categories";
import type {
  MasterCatalogItem,
  MasterCatalogPage,
} from "@/server/queries/master-catalog";
import {
  addMasterProductsToStoreAction,
  fetchMasterCatalogBootstrapAction,
  fetchMasterCatalogPageAction,
  type AddMasterProductsInput,
} from "@/server/actions/master-catalog";

const EMPTY_PAGE: MasterCatalogPage = {
  items: [],
  total: 0,
  page: 1,
  pageSize: 20,
  totalPages: 0,
};

type Draft = { priceSar: string; stockQty: string };

const controlCls =
  "w-full rounded-xl border border-line bg-surface-page px-3 py-2 text-sm";
const miniInputCls =
  "w-24 rounded-lg border border-line bg-surface-page px-2 py-1 text-sm";

export function MasterListCheckboxPanel({ locale }: { locale: string }) {
  const ar = locale === "ar";

  const [categories, setCategories] = useState<ActiveCategory[]>([]);
  const [pageData, setPageData] = useState<MasterCatalogPage>(EMPTY_PAGE);
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [search, setSearch] = useState("");

  const [selectAllMatching, setSelectAllMatching] = useState(false);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [drafts, setDrafts] = useState<Map<string, Draft>>(new Map());

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const requestId = useRef(0);
  const bootstrapped = useRef(false);

  const loadPage = useCallback(
    (page: number, nextCategoryIds: string[], nextSearch: string) => {
      const current = ++requestId.current;
      setError(null);
      setIsLoading(true);
      void fetchMasterCatalogPageAction(locale, {
        page,
        categoryIds: nextCategoryIds,
        search: nextSearch,
      }).then((result) => {
        if (current !== requestId.current) return;
        setIsLoading(false);
        if (result.error || !result.data) {
          setError(result.error ?? (ar ? "تعذر التحميل." : "Could not load."));
          return;
        }
        setPageData(result.data);
      });
    },
    [ar, locale]
  );

  useEffect(() => {
    const current = ++requestId.current;
    setIsLoading(true);
    void fetchMasterCatalogBootstrapAction(locale).then((result) => {
      if (current !== requestId.current) return;
      setIsLoading(false);
      bootstrapped.current = true;
      if (result.error || !result.data) {
        setError(result.error ?? (ar ? "تعذر التحميل." : "Could not load."));
        return;
      }
      setCategories(result.categories ?? []);
      setPageData(result.data);
    });
  }, [ar, locale]);

  useEffect(() => {
    if (!bootstrapped.current) return;
    setSelectAllMatching(false);
    setExcluded(new Set());
    const timer = setTimeout(() => loadPage(1, categoryIds, search), 250);
    return () => clearTimeout(timer);
  }, [categoryIds, search, loadPage]);

  const toggle = useCallback((item: MasterCatalogItem, checked: boolean) => {
    setSuccess(null);
    if (item.alreadyAdded) return;
    setSelectAllMatching((all) => {
      if (all) {
        setExcluded((prev) => {
          const next = new Set(prev);
          if (checked) next.delete(item.id);
          else next.add(item.id);
          return next;
        });
        return all;
      }
      setPicked((prev) => {
        const next = new Set(prev);
        if (checked) next.add(item.id);
        else next.delete(item.id);
        return next;
      });
      return all;
    });
  }, []);

  const patchDraft = useCallback(
    (item: MasterCatalogItem, patch: Partial<Draft>) => {
      setDrafts((prev) => {
        const next = new Map(prev);
        const current = prev.get(item.id) ?? {
          priceSar: item.suggestedPriceSar ? String(item.suggestedPriceSar) : "",
          stockQty: String(DEFAULT_MASTER_STOCK_QTY),
        };
        next.set(item.id, { ...current, ...patch });
        return next;
      });
    },
    []
  );

  function selectAllMatchingProducts() {
    setSuccess(null);
    setError(null);
    setSelectAllMatching(true);
    setExcluded(new Set());
    setPicked(new Set());
  }

  function clearSelection() {
    setSelectAllMatching(false);
    setExcluded(new Set());
    setPicked(new Set());
    setSuccess(null);
  }

  const selectedCount = selectAllMatching
    ? Math.max(0, pageData.total - excluded.size)
    : picked.size;

  function invalidDraft(): string | null {
    for (const [, draft] of drafts) {
      if (draft.priceSar === "") continue;
      const price = Number(draft.priceSar);
      if (!Number.isFinite(price) || price < 0) return draft.priceSar;
    }
    return null;
  }

  function openConfirm() {
    setError(null);
    setSuccess(null);
    const bad = invalidDraft();
    if (bad !== null) {
      setError(ar ? "أحد الأسعار غير صالح." : "One of the prices is invalid.");
      return;
    }
    if (!selectedCount) return;
    setConfirmOpen(true);
  }

  function handleConfirm() {
    const draftPayload: Record<
      string,
      { priceSar?: number; stockQty?: number }
    > = {};
    for (const [id, draft] of drafts) {
      const entry: { priceSar?: number; stockQty?: number } = {};
      if (draft.priceSar !== "") entry.priceSar = Number(draft.priceSar);
      if (draft.stockQty !== "") entry.stockQty = Number(draft.stockQty);
      if (Object.keys(entry).length) draftPayload[id] = entry;
    }

    const input: AddMasterProductsInput = selectAllMatching
      ? {
          mode: "filter",
          categoryIds,
          search,
          excludeIds: [...excluded],
          drafts: draftPayload,
        }
      : { mode: "ids", ids: [...picked], drafts: draftPayload };

    setIsSaving(true);
    void addMasterProductsToStoreAction(locale, input).then((result) => {
      setIsSaving(false);
      setConfirmOpen(false);
      if (result.error) {
        setError(result.error);
        return;
      }
      const added = result.added ?? 0;
      const skipped = result.skipped ?? 0;
      const needsPricing = result.needsPricing ?? 0;
      const notes = [
        skipped
          ? ar
            ? `تم تجاهل ${skipped} موجود مسبقاً`
            : `${skipped} already listed were skipped`
          : null,
        needsPricing
          ? ar
            ? `${needsPricing} بدون سعر تمت إضافتها كغير متاحة`
            : `${needsPricing} without a price were added as unavailable`
          : null,
      ].filter(Boolean);

      setSuccess(
        (ar
          ? `تمت إضافة ${added} منتجاً إلى متجرك`
          : `Added ${added} product${added === 1 ? "" : "s"} to your store`) +
          (notes.length ? ` (${notes.join(" · ")})` : "") +
          "."
      );
      clearSelection();
      setDrafts(new Map());
      loadPage(pageData.page, categoryIds, search);
    });
  }

  const { page, totalPages, total, items } = pageData;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-4 shadow-card md:flex-row md:items-end">
        <label className="flex-1 space-y-1">
          <span className="text-xs font-medium text-ink-muted">
            {ar ? "بحث" : "Search"}
          </span>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              ar ? "اسم المنتج أو رقم الصنف..." : "Product name or item number..."
            }
            className={controlCls}
          />
        </label>
        <div className="space-y-1 md:w-72">
          <span className="text-xs font-medium text-ink-muted">
            {ar ? "الفئات" : "Categories"}
          </span>
          <CategoryCheckboxDropdown
            locale={locale}
            categories={categories}
            selectedIds={categoryIds}
            onChange={setCategoryIds}
            disabled={isSaving}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-ink-muted">
          {isLoading
            ? ar
              ? "جاري التحديث…"
              : "Updating…"
            : ar
              ? `${total} منتج · صفحة ${page} من ${totalPages}`
              : `${total} products · Page ${page} of ${totalPages}`}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={selectAllMatchingProducts}
            disabled={!total}
          >
            {ar ? `اختيار الكل (${total})` : `Select all (${total})`}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={clearSelection}
            disabled={!selectedCount}
          >
            {ar ? "مسح الاختيار" : "Clear"}
          </Button>
        </div>
      </div>

      {selectAllMatching && (
        <p className="rounded-xl border border-brand-light bg-lavender-soft px-3 py-2 text-sm text-brand">
          {ar
            ? `تم اختيار كل المنتجات المطابقة للفلتر (${selectedCount}). المنتجات الموجودة في متجرك سيتم تجاهلها.`
            : `All products matching the current filter are selected (${selectedCount}). Products already in your store will be skipped.`}
        </p>
      )}

      {error && <p className="text-sm font-semibold text-red-700">{error}</p>}
      {success && (
        <p className="text-sm font-semibold text-green-800">{success}</p>
      )}

      {!items.length ? (
        isLoading ? (
          <ProductRowsSkeleton
            rows={8}
            label={ar ? "جاري تحميل المنتجات…" : "Loading products…"}
          />
        ) : (
          <EmptyState
            title={ar ? "لا توجد منتجات" : "No products found"}
            description={
              ar
                ? "جرّب تغيير الفئات أو كلمة البحث."
                : "Try different categories or a different search term."
            }
          />
        )
      ) : (
        <ul
          className={`overflow-hidden rounded-[20px] border border-line ${
            isLoading ? "pointer-events-none opacity-70" : ""
          }`}
        >
          {items.map((item) => (
            <CatalogRow
              key={item.id}
              item={item}
              ar={ar}
              checked={
                item.alreadyAdded
                  ? false
                  : selectAllMatching
                    ? !excluded.has(item.id)
                    : picked.has(item.id)
              }
              draft={drafts.get(item.id)}
              onToggle={toggle}
              onPatchDraft={patchDraft}
            />
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => loadPage(page - 1, categoryIds, search)}
            disabled={page <= 1}
          >
            {ar ? "السابق" : "Previous"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => loadPage(page + 1, categoryIds, search)}
            disabled={page >= totalPages}
          >
            {ar ? "التالي" : "Next"}
          </Button>
        </div>

        <Button
          type="button"
          onClick={openConfirm}
          disabled={!selectedCount}
        >
          {ar
            ? `مراجعة وإضافة (${selectedCount})`
            : `Review & add (${selectedCount})`}
        </Button>
      </div>

      {confirmOpen && (
        <ConfirmDialog
          ar={ar}
          count={selectedCount}
          isSaving={isSaving}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={handleConfirm}
        />
      )}
    </div>
  );
}

const CatalogRow = memo(function CatalogRow({
  item,
  ar,
  checked,
  draft,
  onToggle,
  onPatchDraft,
}: {
  item: MasterCatalogItem;
  ar: boolean;
  checked: boolean;
  draft?: Draft;
  onToggle: (item: MasterCatalogItem, checked: boolean) => void;
  onPatchDraft: (item: MasterCatalogItem, patch: Partial<Draft>) => void;
}) {
  const priceSar =
    draft?.priceSar ??
    (item.suggestedPriceSar ? String(item.suggestedPriceSar) : "");
  const stockQty = draft?.stockQty ?? String(DEFAULT_MASTER_STOCK_QTY);

  return (
    <li className="border-b border-line bg-surface p-3 last:border-b-0">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="checkbox"
          checked={checked}
          disabled={item.alreadyAdded}
          onChange={(e) => onToggle(item, e.target.checked)}
          className="h-4 w-4 shrink-0 accent-brand"
          aria-label={item.displayName}
        />

        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-surface-page">
          {item.imageUrl ? (
            // Native img avoids /_next/image on every row re-render.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.imageUrl}
              alt=""
              width={48}
              height={48}
              className="h-full w-full object-cover"
              loading="lazy"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-sm text-ink-muted">
              🛒
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-ink">{item.displayName}</p>
          <p className="truncate text-xs text-ink-muted">
            {[item.categoryName, item.sku ? `#${item.sku}` : null, item.unit]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>

        {item.alreadyAdded ? (
          <span className="rounded-full bg-surface-page px-3 py-1 text-xs font-semibold text-ink-muted">
            {ar ? "مضاف بالفعل" : "Already added"}
          </span>
        ) : checked ? (
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-1">
              <span className="text-xs text-ink-muted">
                {ar ? "السعر" : "Price"}
              </span>
              <input
                type="number"
                min={0}
                step="0.01"
                value={priceSar}
                onChange={(e) => onPatchDraft(item, { priceSar: e.target.value })}
                className={miniInputCls}
              />
            </label>
            <label className="flex items-center gap-1">
              <span className="text-xs text-ink-muted">{ar ? "الكمية" : "Qty"}</span>
              <input
                type="number"
                min={0}
                step={1}
                value={stockQty}
                onChange={(e) => onPatchDraft(item, { stockQty: e.target.value })}
                className={miniInputCls}
              />
            </label>
          </div>
        ) : (
          <span className="text-xs text-ink-muted">
            {item.suggestedPriceSar
              ? `${ar ? "مقترح" : "Suggested"}: ${item.suggestedPriceSar}`
              : ar
                ? "بدون سعر مقترح"
                : "No suggested price"}
          </span>
        )}
      </div>
    </li>
  );
});

function ProductRowsSkeleton({
  rows,
  label,
}: {
  rows: number;
  label: string;
}) {
  return (
    <ul
      className="overflow-hidden rounded-[20px] border border-line"
      aria-busy="true"
      aria-label={label}
    >
      {Array.from({ length: rows }).map((_, index) => (
        <li
          key={index}
          className="border-b border-line bg-surface p-3 last:border-b-0"
        >
          <div className="flex items-center gap-3">
            <div className="h-4 w-4 shrink-0 animate-pulse rounded bg-surface-page" />
            <div className="h-12 w-12 shrink-0 animate-pulse rounded-xl bg-surface-page" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-3.5 w-1/2 animate-pulse rounded bg-surface-page" />
              <div className="h-3 w-1/3 animate-pulse rounded bg-surface-page" />
            </div>
            <div className="hidden h-6 w-28 animate-pulse rounded bg-surface-page sm:block" />
          </div>
        </li>
      ))}
    </ul>
  );
}

function ConfirmDialog({
  ar,
  count,
  isSaving,
  onCancel,
  onConfirm,
}: {
  ar: boolean;
  count: number;
  isSaving: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
    >
      <div className="w-full max-w-md rounded-[20px] border border-line bg-surface p-5 shadow-card">
        <h2 className="text-base font-bold text-ink">
          {ar ? "تأكيد الإضافة" : "Confirm adding products"}
        </h2>
        <p className="mt-2 text-sm text-ink-muted">
          {ar
            ? `سيتم إضافة ${count} منتجاً إلى متجرك بالسعر المعروض وكمية ${DEFAULT_MASTER_STOCK_QTY} افتراضياً. المنتجات الموجودة مسبقاً سيتم تجاهلها.`
            : `${count} product${count === 1 ? "" : "s"} will be added to your store using the shown price and a default quantity of ${DEFAULT_MASTER_STOCK_QTY}. Products already in your store are skipped.`}
        </p>

        <div className="mt-5 flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={onCancel}
            disabled={isSaving}
          >
            {ar ? "إلغاء" : "Cancel"}
          </Button>
          <Button type="button" onClick={onConfirm} disabled={isSaving}>
            {isSaving
              ? ar
                ? "جاري الإضافة…"
                : "Adding…"
              : ar
                ? "تأكيد الإضافة"
                : "Confirm & add"}
          </Button>
        </div>
      </div>
    </div>
  );
}
