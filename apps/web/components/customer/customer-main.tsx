"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useCartData } from "@/lib/cart/cart-provider";
import { cn } from "@/lib/utils";

function isCustomerHomePath(pathname: string): boolean {
  return /^\/(ar|en)\/?$/.test(pathname);
}

/**
 * Reserves space for BottomNav on mobile, plus the floating CartBar when the
 * cart has items. Desktop CartBar sits at `md:bottom-4` (~64px + 16px); `pb-24`
 * keeps page content (and, with CustomerFooter, the marketing footer) clear.
 */
export function CustomerMain({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { ready, itemCount } = useCartData();
  const hasCart = ready && itemCount > 0;
  const isMobileHome = isCustomerHomePath(pathname);

  return (
    <main
      className={cn(
        "w-full min-w-0 flex-1 sm:px-6 md:px-8 md:pb-12 md:pt-4 lg:px-10 xl:px-12",
        isMobileHome ? "px-3 pt-0" : "px-3 pt-2",
        hasCart
          ? "pb-[calc(10.5rem+env(safe-area-inset-bottom,0px))] md:pb-24"
          : "pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:pb-12"
      )}
    >
      {children}
    </main>
  );
}
