"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  PRODUCT_UNIT_GROUPS,
  normalizePackUnit,
} from "@/lib/products/catalog-import";
import type { MerchantOwnerProduct } from "@/server/queries/merchant-dashboard";

const fieldCls =
  "w-full rounded-xl border border-line bg-surface-page px-3 py-2.5 text-sm";
const labelCls = "text-xs font-bold text-ink-muted";

function ModalShell({
  product,
  ar,
  title,
  onClose,
  onSubmit,
  children,
  submitLabel,
  submitDisabled,
  busy,
  error,
}: {
  product: MerchantOwnerProduct;
  ar: boolean;
  title: string;
  onClose: () => void;
  onSubmit: () => void;
  children: React.ReactNode;
  submitLabel: string;
  submitDisabled?: boolean;
  busy?: boolean;
  error?: string | null;
}) {
  useEffect(() => {
    function onEscape(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onEscape);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onEscape);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
        className="max-h-[92dvh] w-full overflow-y-auto rounded-t-[24px] bg-surface p-5 shadow-xl sm:max-w-md sm:rounded-[24px]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-surface-alt">
              {product.image_url ? (
                <Image
                  src={product.image_url}
                  alt={product.display_name}
                  fill
                  className="object-cover"
                  sizes="48px"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-lg text-ink-muted">
                  🛒
                </div>
              )}
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-ink">
                {product.display_name}
              </h3>
              <p className="text-xs text-ink-muted">{title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={ar ? "إغلاق" : "Close"}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-alt text-lg text-ink-muted"
          >
            ×
          </button>
        </div>

        <div className="mt-5 space-y-4">{children}</div>

        {error && (
          <p className="mt-3 text-sm font-semibold text-red-700">{error}</p>
        )}

        <Button
          type="submit"
          fullWidth
          className="mt-5"
          disabled={busy || submitDisabled}
        >
          {busy ? (ar ? "جاري الحفظ…" : "Saving…") : submitLabel}
        </Button>
      </form>
    </div>
  );
}

/** Change price and/or book in a stock arrival for one listing. */
export function UpdateProductModal({
  product,
  ar,
  busy,
  error,
  onClose,
  onSubmit,
}: {
  product: MerchantOwnerProduct;
  ar: boolean;
  busy?: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (input: { priceSar?: number; receivedQty?: number }) => void;
}) {
  const [price, setPrice] = useState(String(product.price_sar));
  const [receivedQty, setReceivedQty] = useState("");

  const priceChanged =
    price.trim() !== "" && Number(price) !== product.price_sar;
  const hasArrival = receivedQty.trim() !== "" && Number(receivedQty) > 0;

  return (
    <ModalShell
      product={product}
      ar={ar}
      title={ar ? "تحديث السعر والمخزون" : "Update price & stock"}
      onClose={onClose}
      busy={busy}
      error={error}
      submitDisabled={!priceChanged && !hasArrival}
      submitLabel={ar ? "تحديث المنتج" : "Update product"}
      onSubmit={() =>
        onSubmit({
          priceSar: priceChanged ? Number(price) : undefined,
          receivedQty: hasArrival ? Number(receivedQty) : undefined,
        })
      }
    >
      <label className="block space-y-1">
        <span className={labelCls}>{ar ? "السعر (ر.س)" : "Price (SAR)"}</span>
        <input
          type="number"
          min="0"
          step="0.01"
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          className={fieldCls}
        />
      </label>

      <label className="block space-y-1">
        <span className={labelCls}>
          {ar ? "كمية واردة جديدة" : "New stock arrival"}
        </span>
        <input
          type="number"
          min="1"
          step="1"
          inputMode="numeric"
          value={receivedQty}
          onChange={(event) => setReceivedQty(event.target.value)}
          placeholder={ar ? "اتركه فارغاً إن لم يصل مخزون" : "Leave empty if none"}
          className={fieldCls}
        />
        <span className="block text-[11px] text-ink-muted">
          {ar
            ? hasArrival
              ? `حالياً لدينا ${product.stock_qty} وحدة في المخزون — ستصبح ${product.stock_qty + Number(receivedQty)}`
              : `حالياً لدينا ${product.stock_qty} وحدة في المخزون`
            : hasArrival
              ? `Currently we have ${product.stock_qty} units in stock — becomes ${product.stock_qty + Number(receivedQty)}`
              : `Currently we have ${product.stock_qty} units in stock`}
        </span>
      </label>
    </ModalShell>
  );
}

/** Add another pack size of the same product (e.g. 250 g next to 1 kg). */
export function AddSimilarProductModal({
  product,
  ar,
  busy,
  error,
  onClose,
  onSubmit,
}: {
  product: MerchantOwnerProduct;
  ar: boolean;
  busy?: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (input: { unit: string; priceSar: number }) => void;
}) {
  const [groupId, setGroupId] = useState("weight");
  const [pickedUnit, setPickedUnit] = useState("");
  const [customUnit, setCustomUnit] = useState("");
  const [price, setPrice] = useState(String(product.price_sar));

  const group =
    PRODUCT_UNIT_GROUPS.find((item) => item.id === groupId) ??
    PRODUCT_UNIT_GROUPS[0];
  const unit = normalizePackUnit(customUnit) || pickedUnit;

  return (
    <ModalShell
      product={product}
      ar={ar}
      title={ar ? "إضافة حجم آخر" : "Add another pack size"}
      onClose={onClose}
      busy={busy}
      error={error}
      submitDisabled={!unit}
      submitLabel={ar ? "إضافة المنتج" : "Add product"}
      onSubmit={() => onSubmit({ unit, priceSar: Number(price) })}
    >
      <label className="block space-y-1">
        <span className={labelCls}>{ar ? "طريقة البيع" : "Sold by"}</span>
        <select
          value={groupId}
          onChange={(event) => setGroupId(event.target.value)}
          className={fieldCls}
        >
          {PRODUCT_UNIT_GROUPS.map((item) => (
            <option key={item.id} value={item.id}>
              {ar ? item.labelAr : item.labelEn}
            </option>
          ))}
        </select>
      </label>

      <div className="flex flex-wrap gap-2">
        {group.options.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => {
              setPickedUnit(option);
              setCustomUnit("");
            }}
            className={`rounded-full border px-3 py-2 text-xs font-bold ${
              unit === option
                ? "border-brand bg-brand text-white"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            {option}
          </button>
        ))}
      </div>

      <label className="block space-y-1">
        <span className={labelCls}>
          {ar ? "حجم مخصص (إن لم يكن أعلاه)" : "Custom size (if not listed)"}
        </span>
        <input
          type="text"
          value={customUnit}
          onChange={(event) => {
            setCustomUnit(event.target.value);
            if (event.target.value.trim()) setPickedUnit("");
          }}
          placeholder={ar ? "مثال: 750 غرام" : "e.g. 750 g"}
          className={fieldCls}
        />
        {unit && customUnit.trim() && (
          <span className="block text-[11px] text-ink-muted">
            {ar ? "سيُحفظ كـ" : "Saves as"} {unit}
          </span>
        )}
      </label>

      <label className="block space-y-1">
        <span className={labelCls}>
          {ar ? "سعر الوحدة (ر.س)" : "Price per unit (SAR)"}
        </span>
        <input
          type="number"
          min="0"
          step="0.01"
          required
          value={price}
          onChange={(event) => setPrice(event.target.value)}
          className={fieldCls}
        />
      </label>
    </ModalShell>
  );
}
