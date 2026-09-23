"use client";

import { useMemo, useState, useTransition } from "react";
import Image from "next/image";
import { AvailabilityBadge } from "@/components/dashboard/status-badge";
import { EmptyState } from "@/components/shared/empty-state";
import {
  AddSimilarProductModal,
  UpdateProductModal,
} from "@/components/merchant/product-modals";
import { Button } from "@/components/ui/button";
import { formatSar } from "@/lib/utils";
import type { MerchantOwnerProduct } from "@/server/queries/merchant-dashboard";
import {
  addSimilarMerchantProductAction,
  toggleMerchantProductAvailabilityAction,
  updateMerchantProductAction,
} from "@/server/actions/merchant-products";

const PRODUCTS_PER_PAGE = 8;

export function MerchantProductsPanel({
  locale,
  products,
  categories,
}: {
  locale: string;
  products: MerchantOwnerProduct[];
  categories: string[];
}) {
  const ar = locale === "ar";
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [availability, setAvailability] = useState<"all" | "available" | "unavailable">(
    "all"
  );
  const [page, setPage] = useState(1);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [editing, setEditing] = useState<MerchantOwnerProduct | null>(null);
  const [cloning, setCloning] = useState<MerchantOwnerProduct | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (category && p.category_name !== category) return false;
      if (availability === "available" && !p.is_available) return false;
      if (availability === "unavailable" && p.is_available) return false;
      if (!query.trim()) return true;
      const q = query.trim().toLowerCase();
      return (
        p.display_name.toLowerCase().includes(q) ||
        p.name_ar.toLowerCase().includes(q) ||
        p.name_en.toLowerCase().includes(q)
      );
    });
  }, [products, query, category, availability]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PRODUCTS_PER_PAGE));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice(
    (currentPage - 1) * PRODUCTS_PER_PAGE,
    currentPage * PRODUCTS_PER_PAGE
  );

  function toggleAvailability(product: MerchantOwnerProduct) {
    setPendingId(product.id);
    startTransition(async () => {
      await toggleMerchantProductAvailabilityAction(
        locale,
        product.id,
        !product.is_available
      );
      setPendingId(null);
    });
  }

  function submitUpdate(
    product: MerchantOwnerProduct,
    input: { priceSar?: number; receivedQty?: number }
  ) {
    setModalError(null);
    setPendingId(product.id);
    startTransition(async () => {
      const result = await updateMerchantProductAction(
        locale,
        product.id,
        input
      );
      setPendingId(null);
      if (result.error) {
        setModalError(result.error);
        return;
      }
      setEditing(null);
    });
  }

  function submitSimilar(
    product: MerchantOwnerProduct,
    input: { unit: string; priceSar: number }
  ) {
    setModalError(null);
    setPendingId(product.id);
    startTransition(async () => {
      const result = await addSimilarMerchantProductAction(
        locale,
        product.id,
        input
      );
      setPendingId(null);
      if (result.error) {
        setModalError(result.error);
        return;
      }
      setCloning(null);
    });
  }

  function resetPage<T>(setter: (value: T) => void) {
    return (value: T) => {
      setter(value);
      setPage(1);
    };
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-4 shadow-card md:flex-row md:items-end">
        <label className="flex-1 space-y-1">
          <span className="text-xs font-medium text-ink-muted">
            {ar ? "بحث" : "Search"}
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => resetPage(setQuery)(e.target.value)}
            placeholder={ar ? "اسم المنتج..." : "Product name..."}
            className="w-full rounded-xl border border-line bg-surface-page px-3 py-2 text-sm"
          />
        </label>
        <label className="space-y-1 md:w-48">
          <span className="text-xs font-medium text-ink-muted">
            {ar ? "الفئة" : "Category"}
          </span>
          <select
            value={category}
            onChange={(e) => resetPage(setCategory)(e.target.value)}
            className="w-full rounded-xl border border-line bg-surface-page px-3 py-2 text-sm"
          >
            <option value="">{ar ? "الكل" : "All"}</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 md:w-44">
          <span className="text-xs font-medium text-ink-muted">
            {ar ? "التوفر" : "Availability"}
          </span>
          <select
            value={availability}
            onChange={(e) =>
              resetPage(setAvailability)(e.target.value as typeof availability)
            }
            className="w-full rounded-xl border border-line bg-surface-page px-3 py-2 text-sm"
          >
            <option value="all">{ar ? "الكل" : "All"}</option>
            <option value="available">{ar ? "متاح" : "Available"}</option>
            <option value="unavailable">{ar ? "غير متاح" : "Unavailable"}</option>
          </select>
        </label>
      </div>

      <p className="text-sm text-ink-muted">
        {ar
          ? `${filtered.length} من ${products.length} منتج · صفحة ${currentPage} من ${pageCount}`
          : `${filtered.length} of ${products.length} products · Page ${currentPage} of ${pageCount}`}
      </p>

      {!filtered.length ? (
        <EmptyState
          title={ar ? "لا توجد منتجات" : "No products found"}
          description={
            ar
              ? "جرّب تغيير الفلاتر أو أضف منتجاً جديداً أعلاه."
              : "Try changing filters or add a new product above."
          }
        />
      ) : (
        <ul className="overflow-hidden rounded-[20px] border border-line">
          {visible.map((product) => (
            <li
              key={product.id}
              className="border-b border-line bg-surface p-3 last:border-b-0"
            >
              <div className="flex items-center gap-3">
                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-surface-alt">
                  {product.image_url ? (
                    <Image
                      src={product.image_url}
                      alt={product.display_name}
                      fill
                      className="object-cover"
                      sizes="48px"
                      unoptimized={!product.image_url.includes("supabase.co")}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-lg text-ink-muted">
                      🛒
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink">
                    {product.display_name}
                  </p>
                  <p className="truncate text-xs text-ink-muted">
                    {product.category_name ?? "—"} · {product.unit} ·{" "}
                    {formatSar(product.price_sar, ar ? "ar-SA" : "en-SA")} ·{" "}
                    {ar ? "المخزون" : "Stock"} {product.stock_qty}
                  </p>
                </div>
                <AvailabilityBadge
                  available={product.is_available}
                  locale={locale}
                />
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  disabled={isPending && pendingId === product.id}
                  onClick={() => {
                    setModalError(null);
                    setEditing(product);
                  }}
                >
                  {ar ? "تحديث المنتج" : "Update product"}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={isPending && pendingId === product.id}
                  onClick={() => {
                    setModalError(null);
                    setCloning(product);
                  }}
                >
                  {ar ? "إضافة منتج مشابه" : "Add similar product"}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={isPending && pendingId === product.id}
                  onClick={() => toggleAvailability(product)}
                >
                  {product.is_available
                    ? ar
                      ? "إيقاف"
                      : "Disable"
                    : ar
                      ? "تفعيل"
                      : "Enable"}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {pageCount > 1 && (
        <nav
          className="flex items-center justify-between gap-3"
          aria-label={ar ? "صفحات المنتجات" : "Product pages"}
        >
          <Button
            variant="secondary"
            size="sm"
            disabled={currentPage === 1}
            onClick={() => setPage((value) => Math.max(1, value - 1))}
          >
            {ar ? "السابق" : "Previous"}
          </Button>
          <span className="text-xs font-bold text-ink-muted">
            {currentPage} / {pageCount}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={currentPage === pageCount}
            onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
          >
            {ar ? "التالي" : "Next"}
          </Button>
        </nav>
      )}

      {editing && (
        <UpdateProductModal
          product={editing}
          ar={ar}
          busy={isPending && pendingId === editing.id}
          error={modalError}
          onClose={() => {
            setEditing(null);
            setModalError(null);
          }}
          onSubmit={(input) => submitUpdate(editing, input)}
        />
      )}

      {cloning && (
        <AddSimilarProductModal
          product={cloning}
          ar={ar}
          busy={isPending && pendingId === cloning.id}
          error={modalError}
          onClose={() => {
            setCloning(null);
            setModalError(null);
          }}
          onSubmit={(input) => submitSimilar(cloning, input)}
        />
      )}
    </div>
  );
}
