"use client";

import { formatSar } from "@/lib/utils";
import { useCart } from "@/lib/cart/cart-provider";
import { findCartItem } from "@/lib/cart/helpers";
import { useDeliveryLocation } from "@/components/customer/delivery-location-provider";
import type { MerchantProductRow } from "@/server/queries/products";
import { homeCardHover } from "@/lib/home-layout";
import { productIconForName } from "@/lib/product-icons";
import { storeProductHref } from "@/lib/store-product";
import { BagIcon } from "./icons";
import Image from "next/image";
import Link from "next/link";

export type ProductMerchantMeta = {
  merchantId: string;
  merchantName: string;
  deliveryFeeSar: number;
  minOrderSar: number;
  freeDeliveryThresholdSar: number;
  isOpen?: boolean;
  distanceKm?: number | null;
  avgDeliveryMinutes?: number | null;
};

export function ProductCard({
  locale,
  product,
  merchant,
  disabled,
  showMerchantName,
  compact,
  addressId,
}: {
  locale: string;
  product: MerchantProductRow;
  merchant: ProductMerchantMeta;
  disabled?: boolean;
  showMerchantName?: boolean;
  compact?: boolean;
  addressId?: string | null;
}) {
  const ar = locale === "ar";
  const { cart, updateQuantity } = useCart();
  const { guardedAddItem } = useDeliveryLocation();

  const name = product.display_name || (ar ? product.name_ar : product.name_en);
  const fallbackIcon =
    product.image_url
      ? null
      : productIconForName(product.name_en, product.name_ar);
  const discount = Number(product.discount_percent ?? 0);
  const price = Number(product.price_sar) * (1 - discount / 100);
  const available = product.is_available && product.stock_qty > 0;
  const merchantClosed = merchant.isOpen === false;
  const canAdd = available && !merchantClosed;
  const href = storeProductHref(locale, merchant.merchantId, product.id, addressId);
  const inCart = findCartItem(cart, product.id);

  function handleAdd() {
    if (!canAdd || disabled) return;
    guardedAddItem(
      merchant.merchantId,
      merchant.merchantName,
      {
        productId: product.id,
        nameAr: product.name_ar,
        nameEn: product.name_en,
        unit: product.unit,
        unitPriceSar: price,
        quantity: 1,
        imageUrl: product.image_url ?? undefined,
      },
      {
        deliveryFeeSar: merchant.deliveryFeeSar,
        minOrderSar: merchant.minOrderSar,
        freeDeliveryThresholdSar: merchant.freeDeliveryThresholdSar,
      },
      ar ? `أُضيف ${name} إلى سلة ${merchant.merchantName}` : `${name} added to ${merchant.merchantName}`
    );
  }

  return (
    <article
      className={`flex flex-col rounded-[22px] border border-[#ead9fb] bg-white p-[10px] shadow-[0_6px_16px_rgba(54,13,105,.045)] ${homeCardHover} group ${compact ? "w-[168px] shrink-0 snap-start sm:w-[180px]" : ""} ${
        inCart ? "ring-2 ring-ajeeb/35 ring-offset-1" : ""
      }`}
    >
      <Link href={href} className="block">
        <div className="relative mb-3 aspect-square w-full overflow-hidden rounded-2xl bg-gradient-to-br from-ajeeb-lavender via-violet-50 to-white ring-1 ring-ajeeb-border/40">
          {product.image_url ? (
            <Image
              src={product.image_url}
              alt={name}
              fill
              sizes="(max-width: 640px) 45vw, 180px"
              className="object-cover transition-transform duration-300 group-hover:scale-[1.02]"
              unoptimized={!product.image_url.includes("supabase.co")}
            />
          ) : fallbackIcon ? (
            <Image
              src={fallbackIcon}
              alt={name}
              width={160}
              height={160}
              className="h-full w-full object-contain p-3"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-ajeeb-lavender/80">
              <BagIcon className="h-8 w-8 text-ajeeb/45" />
              <span className="text-[10px] font-bold uppercase tracking-wide text-ajeeb/60">
                {product.unit}
              </span>
            </div>
          )}
          {discount > 0 && (
            <span className="absolute start-2 top-2 rounded-full bg-[#e0447f] px-2 py-0.5 text-[10px] font-bold text-white">
              -{discount}%
            </span>
          )}
          {inCart && (
            <span className="absolute end-2 top-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-ajeeb px-1.5 text-[11px] font-bold text-white shadow-sm">
              {inCart.quantity}
            </span>
          )}
        </div>
        <h4 className="line-clamp-2 min-h-[38px] text-sm font-medium leading-snug text-ajeeb-text hover:text-ajeeb">
          {name}
        </h4>
      </Link>
      {showMerchantName && product.merchant_name && (
        <p className="mt-1 line-clamp-1 text-xs font-semibold text-ajeeb">
          {product.merchant_name}
        </p>
      )}
      {merchant.isOpen !== undefined ||
      merchant.distanceKm != null ||
      (merchant.avgDeliveryMinutes != null && merchant.avgDeliveryMinutes > 0) ? (
        <p className="mt-0.5 line-clamp-2 text-[11px] font-semibold leading-snug text-ajeeb-muted">
          {merchant.isOpen === false
            ? ar
              ? "مغلق"
              : "Closed"
            : merchant.isOpen
              ? ar
                ? "مفتوح"
                : "Open"
              : null}
          {merchant.distanceKm != null && Number.isFinite(merchant.distanceKm) ? (
            <>
              {merchant.isOpen !== undefined ? " · " : null}
              {Number(merchant.distanceKm).toFixed(1)} {ar ? "كم" : "km"}
            </>
          ) : null}
          {merchant.avgDeliveryMinutes != null && merchant.avgDeliveryMinutes > 0 ? (
            <>
              {" · "}
              {ar
                ? `${merchant.avgDeliveryMinutes} دقيقة`
                : `${merchant.avgDeliveryMinutes} min`}
            </>
          ) : null}
        </p>
      ) : null}
      <p className="mt-0.5 text-xs font-medium text-ajeeb-muted">{product.unit}</p>

      <div className="mt-2 flex items-end justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-base font-bold text-ajeeb-text">
            {formatSar(price, ar ? "ar-SA" : "en-SA")}
          </span>
          {discount > 0 && (
            <span className="truncate text-xs font-semibold text-ajeeb-muted line-through">
              {formatSar(Number(product.price_sar), ar ? "ar-SA" : "en-SA")}
            </span>
          )}
        </div>

        {!canAdd ? (
          <span className="shrink-0 rounded-full bg-gray-100 px-2.5 py-1.5 text-center text-[10px] font-bold text-gray-400">
            {merchantClosed
              ? ar
                ? "مغلق"
                : "Closed"
              : ar
                ? "غير متوفر"
                : "Unavailable"}
          </span>
        ) : inCart ? (
          <div className="flex shrink-0 items-center gap-1 rounded-full border border-ajeeb/30 bg-ajeeb-lavender/80 px-0.5 py-0.5">
            <button
              type="button"
              aria-label={ar ? "تقليل" : "Decrease"}
              onClick={() => updateQuantity(product.id, inCart.quantity - 1)}
              className="touch-manipulation flex h-8 w-8 items-center justify-center rounded-full text-base font-extrabold text-ajeeb transition-transform active:scale-90 hover:bg-white"
            >
              −
            </button>
            <span
              key={inCart.quantity}
              className="animate-qty-pop min-w-[1ch] text-center text-sm font-extrabold tabular-nums text-ajeeb-text"
            >
              {inCart.quantity}
            </span>
            <button
              type="button"
              aria-label={ar ? "زيادة" : "Increase"}
              onClick={() =>
                inCart.quantity < product.stock_qty &&
                updateQuantity(product.id, inCart.quantity + 1)
              }
              className="touch-manipulation flex h-8 w-8 items-center justify-center rounded-full text-base font-extrabold text-ajeeb transition-transform active:scale-90 hover:bg-white"
            >
              +
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleAdd}
            disabled={disabled}
            aria-label={ar ? "أضف" : "Add"}
            className="touch-manipulation flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#5607a8] text-lg font-bold text-white shadow-[0_6px_16px_rgba(86,7,168,.28)] transition-all hover:bg-ajeeb-deep active:scale-90 disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-400 disabled:active:scale-100 md:h-10 md:w-10"
          >
            +
          </button>
        )}
      </div>
    </article>
  );
}
