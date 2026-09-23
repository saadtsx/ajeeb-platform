"use client";

import { useMemo, useState } from "react";
import type { MerchantProductRow } from "@/server/queries/products";
import type { ProductMerchantMeta } from "@/components/ajeeb/product-card";
import { ProductGallery } from "@/components/customer/product-gallery";
import { useCart } from "@/lib/cart/cart-provider";
import { findCartItem } from "@/lib/cart/helpers";
import { useDeliveryLocation } from "@/components/customer/delivery-location-provider";
import { homeCard } from "@/lib/home-layout";
import { limitProductGallery } from "@/lib/products/gallery";
import {
  packGroupLabel,
  productTitleWithoutPack,
  salePriceSar,
} from "@/lib/products/size-options";
import { formatSar } from "@/lib/utils";
import { CashIcon } from "@/components/ajeeb/icons";

export function ProductDetailActions({
  locale,
  product,
  sizeOptions,
  merchant,
  storeName,
  description,
}: {
  locale: string;
  product: MerchantProductRow;
  sizeOptions: MerchantProductRow[];
  merchant: ProductMerchantMeta;
  storeName: string;
  description: string | null;
}) {
  const ar = locale === "ar";
  const sar = ar ? "ar-SA" : "en-SA";
  const { cart, updateQuantity } = useCart();
  const { guardedAddItem } = useDeliveryLocation();
  const options = sizeOptions.length ? sizeOptions : [product];
  const [selectedId, setSelectedId] = useState(product.id);
  const [qty, setQty] = useState(1);

  const selected = options.find((row) => row.id === selectedId) ?? product;
  const title = productTitleWithoutPack(selected);
  const discount = Number(selected.discount_percent ?? 0);
  const unitPrice = salePriceSar(selected);
  const available = selected.is_available && selected.stock_qty > 0;
  const maxQty = Math.max(1, selected.stock_qty);
  const inCart = findCartItem(cart, selected.id);
  const images = limitProductGallery([
    ...product.image_urls,
    product.image_url,
    selected.image_url,
  ]);
  const sizeLabel = packGroupLabel(selected.unit, ar);
  const lineTotal = unitPrice * qty;

  const sizeHint = useMemo(() => {
    if (options.length > 1) {
      return ar ? "اختر الحجم لتحديث السعر" : "Choose a size to update the price";
    }
    return null;
  }, [ar, options.length]);

  function selectSize(id: string) {
    setSelectedId(id);
    setQty((current) => Math.max(1, current));
  }

  function bumpQty(delta: number) {
    if (!available) return;
    setQty((current) => Math.max(1, current + delta));
  }

  function addSelected() {
    if (!available) return;
    const toast = ar
      ? `أُضيف ${title} إلى سلة ${merchant.merchantName}`
      : `${title} added to ${merchant.merchantName}`;
    guardedAddItem(
      merchant.merchantId,
      merchant.merchantName,
      {
        productId: selected.id,
        nameAr: selected.name_ar,
        nameEn: selected.name_en,
        unit: selected.unit,
        unitPriceSar: unitPrice,
        quantity: qty,
        imageUrl: selected.image_url ?? product.image_url ?? undefined,
      },
      {
        deliveryFeeSar: merchant.deliveryFeeSar,
        minOrderSar: merchant.minOrderSar,
        freeDeliveryThresholdSar: merchant.freeDeliveryThresholdSar,
      },
      toast
    );
  }

  function handleAdd() {
    if (!available) return;
    addSelected();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-8">
      <div className="lg:sticky lg:top-24 lg:self-start">
        <ProductGallery
          images={images}
          alt={title}
          discountPercent={discount}
          discountLabel={ar ? `${discount}% خصم` : `${discount}% off`}
        />
      </div>

      <section className={`${homeCard} space-y-5 p-5 sm:p-6`}>
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-ajeeb">
            {selected.merchant_name || storeName}
          </p>
          <h1 className="text-2xl font-extrabold leading-tight text-ajeeb-text md:text-[2rem]">
            {title}
          </h1>
          {selected.category_name && (
            <p className="text-sm font-semibold text-ajeeb-muted">{selected.category_name}</p>
          )}
        </div>

        <div className="flex flex-wrap items-end gap-x-3 gap-y-1">
          <span className="text-3xl font-extrabold tracking-tight text-ajeeb">
            {formatSar(unitPrice, sar)}
          </span>
          {discount > 0 && (
            <span className="text-base font-semibold text-ajeeb-muted line-through">
              {formatSar(Number(selected.price_sar), sar)}
            </span>
          )}
        </div>
        <p className="text-xs font-semibold text-ajeeb-muted">
          {ar ? "شامل ضريبة القيمة المضافة" : "VAT included"}
        </p>

        <div className="flex items-center gap-2.5 rounded-2xl border border-ajeeb-border/60 bg-ajeeb-lavender/40 px-3.5 py-2.5">
          <CashIcon className="h-4 w-4 shrink-0 text-ajeeb" />
          <p className="text-xs font-semibold text-ajeeb-text">
            {ar
              ? "ادفع نقداً أو بشبكة عند الاستلام — لا حاجة للدفع الآن"
              : "Pay cash or card on delivery — nothing to pay now"}
          </p>
        </div>

        {description ? (
          <p className="text-sm leading-relaxed text-ajeeb-text">{description}</p>
        ) : (
          <p className="text-sm text-ajeeb-muted">
            {ar
              ? "لا يوجد وصف إضافي لهذا المنتج."
              : "No extra description is available for this product."}
          </p>
        )}

        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <p className="text-sm font-extrabold text-ajeeb-text">{sizeLabel}</p>
            {sizeHint && <p className="text-xs font-medium text-ajeeb-muted">{sizeHint}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {options.map((option) => {
              const optionPrice = salePriceSar(option);
              const selectedSize = option.id === selected.id;
              const optionAvailable = option.is_available && option.stock_qty > 0;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => selectSize(option.id)}
                  disabled={!optionAvailable}
                  className={`min-w-[92px] rounded-2xl border px-3 py-2.5 text-start transition ${
                    selectedSize
                      ? "border-ajeeb bg-ajeeb-lavender shadow-sm ring-1 ring-ajeeb/30"
                      : "border-ajeeb-border/80 bg-white hover:border-ajeeb/40"
                  } ${optionAvailable ? "" : "cursor-not-allowed opacity-50"}`}
                >
                  <span className="block text-sm font-extrabold text-ajeeb-text">
                    {option.unit}
                  </span>
                  <span className="mt-0.5 block text-[11px] font-bold text-ajeeb">
                    {formatSar(optionPrice, sar)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop: inline in the details panel, per spec. Mobile uses the sticky footer below. */}
        <div className="hidden md:block">{renderQtyAndAdd()}</div>
      </section>

      {/* Mobile: sticky footer so quantity + add-to-cart stay reachable without scrolling. */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-ajeeb-border bg-white p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] shadow-[0_-4px_18px_rgba(45,17,84,0.08)] md:hidden">
        {renderQtyAndAdd()}
      </div>
    </div>
  );

  function renderQtyAndAdd() {
    return (
      <div className="space-y-3 rounded-2xl bg-ajeeb-lavender/60 p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-extrabold text-ajeeb-text">
            {ar ? "الكمية" : "Quantity"}
          </p>
          <div className="flex items-center rounded-2xl bg-white ring-1 ring-ajeeb-border/70">
            <button
              type="button"
              aria-label={ar ? "تقليل" : "Decrease"}
              onClick={() => bumpQty(-1)}
              disabled={!available || qty <= 1}
              className="touch-manipulation flex h-[42px] w-[42px] items-center justify-center text-lg font-extrabold text-ajeeb disabled:text-ajeeb-muted"
            >
              −
            </button>
            <span
              key={`${selected.id}-${qty}`}
              className="animate-qty-pop min-w-8 text-center text-sm font-extrabold tabular-nums text-ajeeb-text"
            >
              {qty}
            </span>
            <button
              type="button"
              aria-label={ar ? "زيادة" : "Increase"}
              onClick={() => bumpQty(1)}
              disabled={!available || qty >= maxQty}
              className="touch-manipulation flex h-[42px] w-[42px] items-center justify-center text-lg font-extrabold text-ajeeb disabled:text-ajeeb-muted"
            >
              +
            </button>
          </div>
        </div>

        <div className="flex items-baseline justify-between gap-3">
          <span className="text-xs font-bold text-ajeeb-muted">{ar ? "الإجمالي" : "Total"}</span>
          <span className="text-lg font-extrabold text-ajeeb-text">
            {formatSar(lineTotal, sar)}
          </span>
        </div>

        {!available ? (
          <p className="rounded-2xl bg-gray-100 px-4 py-3 text-center text-sm font-bold text-gray-400">
            {ar ? "غير متوفر" : "Unavailable"}
          </p>
        ) : (
          <button
            type="button"
            onClick={handleAdd}
            className="min-h-14 w-full rounded-2xl bg-ajeeb text-sm font-extrabold text-white shadow-sm transition [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-deep active:scale-[0.99]"
          >
            {inCart
              ? ar
                ? `أضف إلى السلة · ${inCart.quantity} في السلة`
                : `Add to cart · ${inCart.quantity} in basket`
              : ar
                ? "أضف إلى السلة"
                : "Add to cart"}
          </button>
        )}

        {inCart && available && (
          <button
            type="button"
            onClick={() => updateQuantity(selected.id, 0)}
            className="w-full text-center text-xs font-bold text-ajeeb hover:underline"
          >
            {ar ? "إزالة من السلة" : "Remove from basket"}
          </button>
        )}
      </div>
    );
  }
}
