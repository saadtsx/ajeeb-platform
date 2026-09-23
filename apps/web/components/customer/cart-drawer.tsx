"use client";

import { useEffect, useRef } from "react";
import { useCartData, useCartDrawer } from "@/lib/cart/cart-provider";
import { cartHasItems } from "@/lib/cart/helpers";
import { CartContents, CartDrawerFooter } from "./cart-contents";
import { CartSkeleton } from "./cart-skeleton";
import { CloseIcon } from "@/components/ajeeb/icons";

export function CartDrawer({ locale }: { locale: string }) {
  const { cartDrawerOpen, closeCartDrawer } = useCartDrawer();
  const { ready, cart } = useCartData();
  const ar = locale === "ar";
  const sheetRef = useRef<HTMLElement>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!cartDrawerOpen) return;
    lastFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeCartDrawer();
    };
    window.addEventListener("keydown", onKey);
    const t = window.setTimeout(() => {
      sheetRef.current?.querySelector<HTMLElement>("button")?.focus();
    }, 100);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(t);
      lastFocusRef.current?.focus?.();
    };
  }, [cartDrawerOpen, closeCartDrawer]);

  if (!cartDrawerOpen) return null;

  const hasItems = ready && cart && cart.groups.some((group) => group.items.length > 0);

  return (
    <div className="fixed inset-0 z-[60]">
      <button
        type="button"
        aria-label={ar ? "إغلاق السلة" : "Close basket"}
        className="absolute inset-0 animate-fade-in-backdrop bg-black/40"
        onClick={closeCartDrawer}
      />
      <aside
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-label={ar ? "سلة التسوق" : "Your cart"}
        className="ajeeb-fixed-layer absolute inset-x-0 bottom-0 flex max-h-[92dvh] animate-slide-up-sheet flex-col rounded-t-3xl border border-ajeeb-border/60 bg-white shadow-2xl will-change-transform md:inset-y-0 md:start-auto md:end-0 md:h-full md:max-h-none md:w-[min(420px,100vw)] md:animate-none md:rounded-none md:rounded-s-3xl"
      >
        <div className="flex shrink-0 flex-col items-center border-b border-ajeeb-border/70 px-5 pt-3 pb-3">
          <span
            className="mb-2 h-1 w-10 rounded-full bg-ajeeb-border md:hidden"
            aria-hidden
          />
          <div className="flex w-full items-center justify-between">
        <h2 className="text-lg font-extrabold text-ajeeb-text">
            {ar ? "سلة التسوق" : "Your cart"}
          </h2>
            <button
              type="button"
              onClick={closeCartDrawer}
              className="touch-manipulation flex h-11 w-11 items-center justify-center rounded-full text-ajeeb-muted transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-lavender [@media(hover:hover)_and_(pointer:fine)]:hover:text-ajeeb-text"
              aria-label={ar ? "إغلاق" : "Close"}
            >
              <CloseIcon className="h-5 w-5" />
            </button>
          </div>
        </div>
        <div className="ajeeb-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4">
          {!ready ? (
            <CartSkeleton variant="drawer" />
          ) : (
            <CartContents locale={locale} variant="drawer" onClose={closeCartDrawer} />
          )}
        </div>
        {hasItems && (
          <div className="shrink-0">
            <CartDrawerFooter locale={locale} onClose={closeCartDrawer} />
          </div>
        )}
      </aside>
    </div>
  );
}
