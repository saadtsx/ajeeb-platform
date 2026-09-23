"use client";

import { Suspense, useState } from "react";
import { useTranslations } from "next-intl";
import type { CustomerAddressRow } from "@/server/queries/addresses";
import { NavbarLocationDropdown } from "@/components/customer/navbar-location-dropdown";
import { useMdUp } from "@/lib/md-up";
import { FilterIcon, SearchIcon } from "./icons";
import { MobileSearchMode } from "./mobile-search-mode";

function FoldLocationFallback() {
  return (
    <div
      className="h-9 w-32 animate-pulse rounded-lg bg-white/20"
      aria-hidden
    />
  );
}

/** Home-only search entry. Desktop search lives in the header (`NavbarSearch`). */
export function HomepageSearchPill({
  locale,
  flush = false,
}: {
  locale: string;
  flush?: boolean;
}) {
  const t = useTranslations("home");
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        data-ajeeb-search="home-pill"
        aria-label={t("searchAriaLabel")}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={
          flush
            ? "flex min-h-[52px] w-full items-center gap-2 rounded-b-[26px] bg-transparent px-3 py-1.5 text-start [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-lavender/40 sm:gap-3"
            : "flex min-h-[52px] w-full items-center gap-2 rounded-full border border-white/70 bg-white px-2 py-1.5 text-start shadow-[0_10px_32px_rgba(45,17,84,0.11)] sm:gap-3 sm:px-3"
        }
      >
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ajeeb-muted">
          <SearchIcon className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1 truncate text-sm text-ajeeb-muted/90">
          {t("searchPlaceholder")}
        </span>
        <span
          aria-label={t("filterUnavailable")}
          title={t("filterUnavailable")}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ajeeb-muted/80"
        >
          <FilterIcon className="h-5 w-5" />
        </span>
      </button>
      {open ? (
        <MobileSearchMode
          locale={locale}
          onClose={() => setOpen(false)}
          onSubmit={(term) => {
            // Hard navigation matches Stores MobileSearchMode submit.
            // router.push is aborted when go() unmounts this portal.
            window.location.assign(
              `/${locale}/stores${term ? `?q=${encodeURIComponent(term)}` : ""}`
            );
          }}
        />
      ) : null}
    </>
  );
}

/**
 * Compact "Deliver to [address] ▾" trigger for the hero's top row, sitting
 * right under the navbar rather than inside a floating card. Mobile only
 * (parent is also `md:hidden`) — unmount on md+ so desktop does not hydrate
 * a CSS-hidden island.
 */
export function HomeAddressCompact({
  locale,
  addresses,
  isLoggedIn,
  nearbyCount,
  deliveryArea,
  isPreview,
}: {
  locale: string;
  addresses: CustomerAddressRow[];
  isLoggedIn: boolean;
  nearbyCount: number;
  deliveryArea: string | null;
  isPreview: boolean;
}) {
  const isMdUp = useMdUp();
  if (isMdUp) return null;

  return (
    <Suspense fallback={<FoldLocationFallback />}>
      <NavbarLocationDropdown
        locale={locale}
        addresses={addresses}
        isLoggedIn={isLoggedIn}
        variant="compact"
        nearbyCount={nearbyCount}
        deliveryArea={deliveryArea}
        isPreview={isPreview}
      />
    </Suspense>
  );
}
