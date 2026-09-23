"use client";

import { usePathname } from "next/navigation";
import { formatSar } from "@/lib/utils";
import { useCart } from "@/lib/cart/cart-provider";
import { LottiePlayer } from "@/components/shared/lottie-player";

export function CartBar({ locale }: { locale: string }) {
  const pathname = usePathname();
  const { cart, ready, itemCount, subtotal, revision, openCartDrawer, cartDrawerOpen } =
    useCart();
  const ar = locale === "ar";

  const hideOnRoute =
    pathname.includes("/checkout") ||
    pathname.includes("/cart") ||
    pathname.includes("/products/");
  if (!ready || !cart || itemCount === 0 || hideOnRoute) return null;

  const belowGroup = cart.groups.find(
    (group) => group.minOrderSar > 0 && group.items.reduce((sum, item) => sum + item.unitPriceSar * item.quantity, 0) < group.minOrderSar
  );
  const remaining = belowGroup
    ? belowGroup.minOrderSar -
      belowGroup.items.reduce((sum, item) => sum + item.unitPriceSar * item.quantity, 0)
    : 0;
  const belowMin = Boolean(belowGroup && remaining > 0);
  const storeLabel =
    cart.groups.length > 1
      ? ar
        ? `${cart.groups.length} بقالات`
        : `${cart.groups.length} stores`
      : cart.groups[0]?.merchantName ?? "";

  return (
    <div className="animate-cart-bar-in fixed inset-x-4 bottom-[calc(4.25rem+env(safe-area-inset-bottom,0px))] z-30 md:bottom-4">
      <div className="ajeeb-glass-dark mx-auto w-full max-w-3xl overflow-hidden rounded-2xl">
        <button
          type="button"
          onClick={openCartDrawer}
          aria-haspopup="dialog"
          aria-expanded={cartDrawerOpen}
          className="flex w-full flex-col gap-1 px-4 py-3 text-white transition-transform active:scale-[0.98] sm:px-5"
        >
          <div className="flex items-center gap-3">
            <LottiePlayer path="/lottie/basket-sparkle.json" className="h-7 w-7 shrink-0" />
            <span
              key={revision}
              className="animate-qty-pop flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full bg-[#5607a8] px-1.5 text-sm font-bold tabular-nums"
            >
              {itemCount > 99 ? "99+" : itemCount}
            </span>
            <span className="flex-1 truncate text-start text-sm font-bold">
              {ar ? "عرض السلة" : "View cart"}
            </span>
            <span className="shrink-0 text-sm font-bold tabular-nums">
              {formatSar(subtotal, ar ? "ar-SA" : "en-SA")}
            </span>
          </div>
          {belowMin ? (
            <p className="truncate text-start text-[11px] font-semibold text-white/75">
              {ar
                ? `أضف ${formatSar(remaining, "ar-SA")} للحد الأدنى`
                : `Add ${formatSar(remaining, "en-SA")} more to checkout`}
            </p>
          ) : cart.groups.length > 1 ? (
            <p className="truncate text-start text-[11px] font-medium text-white/60">
              {ar ? `${cart.groups.length} متاجر` : `${cart.groups.length} stores`}
            </p>
          ) : null}
        </button>
      </div>
    </div>
  );
}
