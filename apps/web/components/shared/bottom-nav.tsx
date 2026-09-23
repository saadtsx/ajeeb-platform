"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useCartDrawer } from "@/lib/cart/cart-provider";
import { useCartBadgePulse } from "@/lib/cart/use-cart-badge-pulse";
import { RoutePrefetch } from "@/components/shared/route-prefetch";
import { NavBrandIcon } from "@/components/ajeeb/brand-icon";
import type { NavBrandIconName } from "@/lib/icon-assets";

const items: { key: NavBrandIconName; href: string }[] = [
  { key: "home", href: "" },
  { key: "stores", href: "/stores" },
  { key: "cart", href: "/cart" },
  { key: "orders", href: "/orders" },
  { key: "profile", href: "/profile" },
];

export function BottomNav({ locale }: { locale: string }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const { itemCount, ready, pulse } = useCartBadgePulse();
  const { openCartDrawer } = useCartDrawer();

  const prefetchHrefs = items
    .filter((item) => item.key !== "cart")
    .map((item) => `/${locale}${item.href}`);

  // Product detail owns a sticky quantity/add-to-cart footer — the tab bar
  // must not compete with it.
  if (pathname.includes("/products/")) return null;

  return (
    <nav
      className="ajeeb-fixed-layer fixed inset-x-0 bottom-0 z-40 border-t border-ajeeb-border/70 bg-white/[0.98] pb-safe shadow-[0_-4px_18px_rgba(45,17,84,0.07)] backdrop-blur-xl md:hidden"
      aria-label={t("mainNavigation")}
    >
      <RoutePrefetch hrefs={prefetchHrefs} />
      <ul className="mx-auto flex min-h-[64px] max-w-lg items-stretch justify-between px-3 pb-1 pt-1.5">
        {items.map((item) => {
          const href = `/${locale}${item.href}`;
          const active =
            item.href === ""
              ? pathname === `/${locale}` || pathname === `/${locale}/`
              : pathname.startsWith(href);
          const showBadge = item.key === "cart" && ready && itemCount > 0;
          const label = item.key === "orders" ? t("ordersShort") : t(item.key);

          const className = cn(
            "relative flex min-h-[56px] w-full min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1 text-[10px] font-semibold leading-none transition-[color,background-color,transform] duration-150 touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ajeeb/35 active:scale-95 motion-reduce:transition-none motion-reduce:active:scale-100",
            active
              ? "bg-ajeeb-lavender/70 font-bold text-ajeeb"
              : "text-ajeeb-muted [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-lavender/45 [@media(hover:hover)_and_(pointer:fine)]:hover:text-ajeeb"
          );

          const inner = (
            <>
              <span className="relative flex h-6 w-7 items-center justify-center">
                <NavBrandIcon
                  name={item.key}
                  className="h-6 w-6"
                  filled={active}
                />
                {showBadge && (
                  <span
                    className={cn(
                      "absolute -end-1.5 -top-1.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-ajeeb px-1 text-[9px] font-bold leading-none text-white shadow-sm transition-transform duration-150 motion-reduce:transition-none",
                      pulse ? "scale-125" : "scale-100",
                      "motion-reduce:scale-100"
                    )}
                  >
                    {itemCount > 99 ? "99+" : itemCount}
                  </span>
                )}
              </span>
              <span className="max-w-full truncate">{label}</span>
            </>
          );

          return (
            <li key={item.key} className="flex min-w-0 flex-1">
              {item.key === "cart" ? (
                <button
                  type="button"
                  onClick={openCartDrawer}
                  className={className}
                  aria-current={active ? "page" : undefined}
                >
                  {inner}
                </button>
              ) : (
                <Link
                  href={href}
                  prefetch
                  className={className}
                  aria-current={active ? "page" : undefined}
                >
                  {inner}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
