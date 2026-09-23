"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { SessionUser } from "@/lib/auth/get-session";
import type { CustomerAddressRow } from "@/server/queries/addresses";
import { useCartDrawer } from "@/lib/cart/cart-provider";
import { useCartBadgePulse } from "@/lib/cart/use-cart-badge-pulse";
import { AccountMenu } from "@/components/customer/account-menu";
import { Logo } from "@/components/shared/logo";
import { RoutePrefetch } from "@/components/shared/route-prefetch";
import { ROLE_HOME_PATH } from "@/lib/auth/roles";
import { useMdUp } from "@/lib/md-up";
import { cn } from "@/lib/utils";
import {
  CartIcon,
  OrdersIcon,
  PinIcon,
  SearchIcon,
  StoreIcon,
  UserIcon,
} from "./icons";

/**
 * Customer header contract (`md` = 768, same as BottomNav / footer)
 *
 * MOBILE (< 768)
 * - Compact header: logo, location chip (when not Home / Location / Addresses / Profile),
 *   cart button, account. Search is NOT in the header.
 * - Home hero owns overlay location + HomepageSearchPill (not this file).
 * - Stores / Orders live in BottomNav, not the header.
 * - Compact EN/عربي toggle sits next to the cart button.
 *
 * DESKTOP (>= 768)
 * - Location dropdown, NavbarSearch, Stores, Orders, cart, account.
 * - NavbarSearch mounts only when md+ (not CSS-hidden on mobile).
 */
const NavbarSearch = dynamic(
  () => import("./navbar-search").then((mod) => mod.NavbarSearch),
  { ssr: false, loading: () => <SearchFallback /> }
);

const NavbarLocationDropdown = dynamic(
  () =>
    import("@/components/customer/navbar-location-dropdown").then(
      (mod) => mod.NavbarLocationDropdown
    ),
  { ssr: false, loading: () => <LocationDropdownFallback /> }
);

const headerControlHover =
  "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-lavender/80";
const headerControlFocus =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ajeeb/35";

function isCustomerHomePath(pathname: string): boolean {
  return /^\/(ar|en)\/?$/.test(pathname);
}

function NavIconBadge({
  badge,
  badgePulse,
  children,
}: {
  badge?: number;
  badgePulse?: boolean;
  children: React.ReactNode;
}) {
  return (
    <span className="relative">
      {children}
      {badge !== undefined && badge > 0 && (
        <span
          className={cn(
            "absolute -end-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-ajeeb px-1 text-[10px] font-bold leading-none text-white transition-transform duration-150 motion-reduce:transition-none motion-reduce:scale-100",
            badgePulse ? "scale-125" : "scale-100"
          )}
        >
          {badge}
        </span>
      )}
    </span>
  );
}

function NavIconLink({
  href,
  label,
  children,
  badge,
  badgePulse,
  compact = false,
  surface = false,
  current = false,
}: {
  href: string;
  label: string;
  children: React.ReactNode;
  badge?: number;
  badgePulse?: boolean;
  compact?: boolean;
  surface?: boolean;
  current?: boolean;
}) {
  return (
    <Link
      href={href}
      prefetch
      aria-label={compact ? label : undefined}
      aria-current={current ? "page" : undefined}
      className={cn(
        compact
          ? "relative flex h-11 w-11 items-center justify-center rounded-full text-ajeeb transition-colors duration-150 motion-reduce:transition-none md:h-auto md:w-auto md:flex-col md:gap-0.5 md:rounded-none md:px-1.5"
          : "relative flex flex-col items-center gap-0.5 px-1.5 text-ajeeb transition-colors duration-150 motion-reduce:transition-none",
        headerControlFocus,
        compact &&
          (surface
            ? "bg-white/95 shadow-[0_4px_14px_rgba(45,17,84,0.12)] ring-1 ring-white/80 md:bg-transparent md:shadow-none md:ring-0 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-white"
            : headerControlHover),
        !compact &&
          "[@media(hover:hover)_and_(pointer:fine)]:hover:text-ajeeb-deep"
      )}
    >
      <NavIconBadge badge={badge} badgePulse={badgePulse}>
        {children}
      </NavIconBadge>
      {compact ? (
        <span className="hidden text-[11px] font-semibold leading-none md:inline">
          {label}
        </span>
      ) : (
        <span className="text-[11px] font-semibold leading-none">{label}</span>
      )}
    </Link>
  );
}

function NavCartButton({
  label,
  children,
  badge,
  badgePulse,
  onClick,
  compact = false,
  surface = false,
}: {
  label: string;
  children: React.ReactNode;
  badge?: number;
  badgePulse?: boolean;
  onClick: () => void;
  compact?: boolean;
  surface?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={cn(
        compact
          ? "relative flex h-11 w-11 touch-manipulation items-center justify-center rounded-full text-ajeeb transition-colors duration-150 motion-reduce:transition-none active:scale-95 motion-reduce:active:scale-100 md:h-auto md:min-h-11 md:w-auto md:flex-col md:gap-0.5 md:rounded-none md:px-1.5"
          : "relative flex touch-manipulation flex-col items-center gap-0.5 px-1.5 text-ajeeb transition-colors duration-150 motion-reduce:transition-none active:scale-95 motion-reduce:active:scale-100",
        headerControlFocus,
        compact &&
          (surface
            ? "bg-white/95 shadow-[0_4px_14px_rgba(45,17,84,0.12)] ring-1 ring-white/80 md:bg-transparent md:shadow-none md:ring-0 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-white"
            : headerControlHover)
      )}
    >
      <NavIconBadge badge={badge} badgePulse={badgePulse}>
        {children}
      </NavIconBadge>
      {compact ? (
        <span className="hidden text-[11px] font-semibold leading-none md:inline" aria-hidden>
          {label}
        </span>
      ) : (
        <span className="text-[11px] font-semibold leading-none" aria-hidden>
          {label}
        </span>
      )}
    </button>
  );
}

function LocationDropdownFallback() {
  return (
    <div className="h-9 w-36 animate-pulse rounded-full bg-ajeeb-lavender/70" aria-hidden />
  );
}

function SearchFallback({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-full border border-transparent bg-ajeeb-lavender/80 px-4 py-2.5",
        className
      )}
      aria-hidden
    >
      <SearchIcon className="h-4 w-4 shrink-0 text-ajeeb-muted" />
      <span className="h-4 w-full rounded bg-transparent" />
    </div>
  );
}

function DesktopLocation({
  locale,
  addresses,
  isLoggedIn,
  isMdUp,
}: {
  locale: string;
  addresses: CustomerAddressRow[];
  isLoggedIn: boolean;
  isMdUp: boolean;
}) {
  return (
    <div className="hidden md:block">
      {isMdUp ? (
        <Suspense fallback={<LocationDropdownFallback />}>
          <NavbarLocationDropdown
            locale={locale}
            addresses={addresses}
            isLoggedIn={isLoggedIn}
          />
        </Suspense>
      ) : (
        <LocationDropdownFallback />
      )}
    </div>
  );
}

/** EN/عربي segmented toggle — swaps the locale segment of the current path, keeping the rest (and query string) intact. Desktop only; mobile uses MobileLocaleToggle instead. */
function LocaleSwitcher({ locale }: { locale: string }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function hrefFor(target: "en" | "ar") {
    const rest = pathname.replace(/^\/(en|ar)/, "") || "/";
    const qs = searchParams.toString();
    return `/${target}${rest}${qs ? `?${qs}` : ""}`;
  }

  return (
    <div className="hidden shrink-0 items-center gap-0.5 rounded-full border border-ajeeb-border bg-white p-0.5 md:flex">
      <Link
        href={hrefFor("ar")}
        className={cn(
          "rounded-full px-3 py-1.5 text-xs font-bold transition-colors",
          locale === "ar" ? "bg-ajeeb text-white" : "text-ajeeb-muted hover:text-ajeeb-text"
        )}
        aria-current={locale === "ar" ? "true" : undefined}
      >
        عربي
      </Link>
      <Link
        href={hrefFor("en")}
        className={cn(
          "rounded-full px-3 py-1.5 text-xs font-bold transition-colors",
          locale === "en" ? "bg-ajeeb text-white" : "text-ajeeb-muted hover:text-ajeeb-text"
        )}
        aria-current={locale === "en" ? "true" : undefined}
      >
        EN
      </Link>
    </div>
  );
}

/** Compact EN/عربي toggle for the mobile header — single tap swaps locale,
 * keeping the current path/query intact. Desktop uses LocaleSwitcher instead. */
function MobileLocaleToggle({
  locale,
  isMobileHome,
}: {
  locale: string;
  isMobileHome: boolean;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const target = locale === "ar" ? "en" : "ar";
  const rest = pathname.replace(/^\/(en|ar)/, "") || "/";
  const qs = searchParams.toString();
  const href = `/${target}${rest}${qs ? `?${qs}` : ""}`;

  return (
    <Link
      href={href}
      aria-label={locale === "ar" ? "Switch to English" : "التبديل إلى العربية"}
      className={cn(
        "flex h-11 w-11 shrink-0 touch-manipulation items-center justify-center rounded-full text-xs font-extrabold text-ajeeb transition-colors duration-150 motion-reduce:transition-none active:scale-95 motion-reduce:active:scale-100 md:hidden",
        headerControlFocus,
        isMobileHome
          ? "bg-white/95 shadow-[0_4px_14px_rgba(45,17,84,0.12)] ring-1 ring-white/80 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-white"
          : headerControlHover
      )}
    >
      {target === "ar" ? "ع" : "EN"}
    </Link>
  );
}

function DesktopSearch({ locale, isMdUp }: { locale: string; isMdUp: boolean }) {
  return (
    <div className="hidden min-w-0 flex-1 md:block">
      {isMdUp ? (
        <Suspense fallback={<SearchFallback />}>
          <NavbarSearch locale={locale} />
        </Suspense>
      ) : (
        <SearchFallback />
      )}
    </div>
  );
}

export function AjeebNavbar({
  locale,
  session,
  addresses,
}: {
  locale: string;
  session: SessionUser | null;
  addresses: CustomerAddressRow[];
}) {
  const ar = locale === "ar";
  const pathname = usePathname();
  const isMobileHome = isCustomerHomePath(pathname);
  const showMobileLocationChip =
    !isMobileHome &&
    !pathname.includes("/select-location") &&
    !pathname.includes("/addresses") &&
    !pathname.includes("/profile");
  const isMdUp = useMdUp();
  const { itemCount, ready, pulse } = useCartBadgePulse();
  const { openCartDrawer } = useCartDrawer();
  const prefetchHrefs = [
    `/${locale}`,
    `/${locale}/stores`,
    `/${locale}/orders`,
    `/${locale}/cart`,
    `/${locale}/checkout`,
    `/${locale}/profile`,
    `/${locale}/addresses`,
    `/${locale}/select-location`,
    session ? `/${locale}${ROLE_HOME_PATH[session.role]}` : `/${locale}/auth/login`,
  ];

  return (
    <header
      className={cn(
        "sticky top-0 z-50 w-full",
        isMobileHome
          ? "max-md:absolute max-md:border-0 max-md:bg-transparent max-md:backdrop-blur-none"
          : "border-b border-ajeeb-border bg-white/95 backdrop-blur",
        "md:border-b md:border-ajeeb-border md:bg-white/95 md:backdrop-blur"
      )}
    >
      <RoutePrefetch hrefs={prefetchHrefs} />
      <div className="flex w-full min-w-0 items-center gap-2 px-4 py-2.5 sm:gap-3 sm:px-6 md:px-8 md:py-3 lg:gap-4 lg:px-10 xl:px-12">
        <Logo locale={locale} />

        {showMobileLocationChip && (
          <Link
            href={`/${locale}/select-location`}
            className="ms-1 flex min-h-11 min-w-0 max-w-[46%] items-center gap-1.5 rounded-full border border-ajeeb-border bg-white px-2.5 py-1.5 text-start md:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ajeeb/35"
            aria-label={ar ? "تغيير موقع التوصيل" : "Change delivery location"}
          >
            <PinIcon className="h-4 w-4 shrink-0 text-ajeeb" />
            <span className="min-w-0 truncate text-xs font-bold text-ajeeb-text">
              {addresses.find((a) => a.is_default)?.label ??
                addresses[0]?.label ??
                (ar ? "الموقع" : "Location")}
            </span>
          </Link>
        )}

        <DesktopLocation
          locale={locale}
          addresses={addresses}
          isLoggedIn={!!session}
          isMdUp={isMdUp}
        />

        <DesktopSearch locale={locale} isMdUp={isMdUp} />

        <LocaleSwitcher locale={locale} />

        <div className="ms-auto flex shrink-0 items-center gap-1 md:gap-2">
          <div className="hidden items-center gap-1 md:flex lg:gap-2">
            <NavIconLink
              href={`/${locale}/stores`}
              label={ar ? "المتاجر" : "Stores"}
              current={pathname.includes("/stores")}
            >
              <StoreIcon className="h-5 w-5" />
            </NavIconLink>
            <NavIconLink
              href={`/${locale}/orders`}
              label={ar ? "طلباتي" : "My orders"}
              current={pathname.includes("/orders")}
            >
              <OrdersIcon className="h-5 w-5" />
            </NavIconLink>
          </div>

          <MobileLocaleToggle locale={locale} isMobileHome={isMobileHome} />

          <NavCartButton
            label={ar ? "السلة" : "Cart"}
            badge={ready ? itemCount : undefined}
            badgePulse={pulse}
            onClick={openCartDrawer}
            compact
            surface={isMobileHome}
          >
            <CartIcon className="h-5 w-5" />
          </NavCartButton>

          {session ? (
            <AccountMenu
              locale={locale}
              session={session}
              isMobileHome={isMobileHome}
            />
          ) : (
            <NavIconLink
              href={`/${locale}/auth/login`}
              label={ar ? "دخول" : "Sign in"}
              compact
              surface={isMobileHome}
            >
              <UserIcon className="h-5 w-5" />
            </NavIconLink>
          )}
        </div>
      </div>
    </header>
  );
}
