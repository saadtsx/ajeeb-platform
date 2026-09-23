"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronIcon } from "./icons";
import { CategoryBrandIcon } from "./brand-icon";
import type { CategoryBrandIconName } from "@/lib/icon-assets";
import { homeSectionTitle } from "@/lib/home-layout";
import {
  resolveShopTypeCarouselItems,
  type ShopTypeCarouselItem,
  type ShopTypeRow,
} from "@/lib/shop-type-assets";
import {
  homeCategoryTileHref,
  type HomeCategoryTile,
} from "@/lib/home-category-tiles";

/** Shared "icon card" treatment: soft lavender-to-purple gradient, rounded
 * square — used for every category tile (homepage row + full /stores grid,
 * mobile and desktop) so the whole set reads as one consistent design. */
const CATEGORY_CARD_GRADIENT =
  "bg-gradient-to-br from-[#F8F3FF] via-[#F0E4FC] to-[#DFC9F7]";

const CATEGORY_ICON_BY_SLUG: Record<string, CategoryBrandIconName> = {
  supermarkets: "basket",
  "fruits-vegetables": "fruit",
  "bakeries-cakes": "bread",
  water: "water",
};

const ICON_BY_KEY: Record<HomeCategoryTile["iconKey"], CategoryBrandIconName> = {
  basket: "basket",
  fruit: "fruit",
  dairy: "dairy",
  bread: "bread",
  meat: "meat",
  water: "water",
  snack: "snack",
  drinks: "drinks",
  household: "household",
};

/** Curated 8-tile "Shop by category" row for the homepage — see lib/home-category-tiles.ts. */
export function HomeCategoryRow({
  locale,
  tiles,
  addressId,
}: {
  locale: string;
  tiles: HomeCategoryTile[];
  addressId?: string | null;
}) {
  const ar = locale === "ar";
  const sectionTitle = ar ? "تسوق حسب القسم" : "Shop by category";

  return (
    <section className="w-full" aria-label={sectionTitle}>
      <div className="mb-3 flex items-end justify-between gap-3 px-1">
        <h2 className={homeSectionTitle}>{sectionTitle}</h2>
        <Link
          href={`/${locale}/stores`}
          className="flex shrink-0 items-center gap-1 text-sm font-bold text-ajeeb transition-colors hover:text-ajeeb-deep"
        >
          {ar ? "عرض الكل" : "See all"}
          <ChevronIcon className="h-3.5 w-3.5 rtl:rotate-180" />
        </Link>
      </div>

      {/* Colored wash the glass cards sit on — without real color behind
       * it, backdrop-blur has nothing to diffuse and just looks flat. */}
      <div className="relative -mx-3 overflow-hidden rounded-[26px] bg-gradient-to-br from-[#f4ecff] via-[#e6d4fb] to-[#c9a3f2] px-3 py-4 sm:mx-0 sm:rounded-[28px] sm:px-5">
        <div
          aria-hidden
          className="pointer-events-none absolute -end-10 -top-14 h-40 w-40 rounded-full bg-[#7c2fd8]/30 blur-3xl"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-16 -start-8 h-44 w-44 rounded-full bg-white/40 blur-3xl"
        />

        <div className="relative flex items-start gap-3 overflow-x-auto ps-1 pe-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:grid sm:grid-cols-4 sm:gap-4 sm:overflow-visible sm:px-0 lg:grid-cols-7">
          {tiles.map((tile) => {
            const iconName = ICON_BY_KEY[tile.iconKey];
            const label = ar ? tile.name_ar : tile.name_en;
            return (
              <Link
                key={tile.id}
                href={homeCategoryTileHref(tile, locale, addressId)}
                className="group flex w-[86px] shrink-0 flex-col items-center gap-1.5 sm:w-full"
              >
                <span
                  className="ajeeb-glass-light flex aspect-square w-full items-center justify-center rounded-2xl text-[#5607a8] transition-transform duration-200 group-hover:scale-[1.04] group-active:scale-[0.97]"
                >
                  <CategoryBrandIcon name={iconName} className="h-[44%] w-[44%]" />
                </span>
                <span className="line-clamp-2 w-full px-0.5 text-center text-[12.5px] font-semibold leading-snug text-ajeeb-text">
                  {label}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function ShopTypeCard({
  locale,
  item,
  isActive,
  expanded = false,
}: {
  locale: string;
  item: ShopTypeCarouselItem;
  isActive: boolean;
  expanded?: boolean;
}) {
  const ar = locale === "ar";
  const label = ar ? item.name_ar : item.name_en;
  const [imgError, setImgError] = useState(false);
  const href = isActive
    ? `/${locale}/stores`
    : `/${locale}/stores?shopType=${item.slug}`;
  const iconName =
    item.imageStyle === "icon" ? CATEGORY_ICON_BY_SLUG[item.slug] : undefined;
  const showImage = !iconName && item.image && !imgError;

  if (iconName) {
    return (
      <Link
        href={href}
        className={`group flex flex-col items-center gap-1.5 ${
          expanded ? "w-full max-w-[86px] mx-auto" : "w-[86px] shrink-0 snap-start"
        }`}
      >
        <span
          className={`relative flex aspect-square w-full items-center justify-center rounded-2xl text-[#5607a8] transition-shadow duration-200 ${CATEGORY_CARD_GRADIENT} ${
            isActive
              ? "ring-2 ring-ajeeb shadow-[0_6px_18px_rgba(108,43,217,0.16)]"
              : "ring-1 ring-[#ead9fb]"
          }`}
        >
          <CategoryBrandIcon name={iconName} className="h-[44%] w-[44%]" />
        </span>
        <span className="line-clamp-2 w-full px-0.5 text-center text-[12.5px] font-semibold leading-snug text-ajeeb-text">
          {label}
        </span>
      </Link>
    );
  }

  return (
    <Link
      href={href}
      className={`group flex flex-col items-center gap-1.5 ${
        expanded
          ? "w-full max-w-[86px] mx-auto"
          : "w-[86px] shrink-0 snap-start"
      }`}
    >
      <span
        className={`relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl transition-shadow duration-200 ${CATEGORY_CARD_GRADIENT} ${
          isActive
            ? "ring-2 ring-ajeeb shadow-[0_6px_18px_rgba(108,43,217,0.16)]"
            : "ring-1 ring-[#E8DFF6]"
        }`}
      >
        {showImage ? (
          <Image
            src={item.image}
            alt={label}
            width={96}
            height={96}
            className="h-[72%] w-[72%] object-contain"
            onError={() => setImgError(true)}
          />
        ) : (
          <span
            className="flex h-full w-full items-center justify-center text-2xl"
            aria-hidden
          >
            {item.emoji}
          </span>
        )}
      </span>
      <span className="line-clamp-2 w-full px-0.5 text-center text-[12.5px] font-semibold leading-snug text-ajeeb-text">
        {label}
      </span>
    </Link>
  );
}

function ShopTypeDesktopCard({
  locale,
  item,
  isActive,
}: {
  locale: string;
  item: ShopTypeCarouselItem;
  isActive: boolean;
}) {
  const ar = locale === "ar";
  const label = ar ? item.name_ar : item.name_en;
  const [imgError, setImgError] = useState(false);
  const href = isActive
    ? `/${locale}/stores`
    : `/${locale}/stores?shopType=${item.slug}`;
  const iconName =
    item.imageStyle === "icon" ? CATEGORY_ICON_BY_SLUG[item.slug] : undefined;
  const showImage = !iconName && item.image && !imgError;

  return (
    <Link
      href={href}
      className={`flex items-center gap-[14px] rounded-[22px] border bg-white p-[14px] transition-colors ${
        isActive
          ? "border-ajeeb shadow-[0_6px_18px_rgba(108,43,217,0.12)]"
          : "border-[#ead9fb] hover:border-ajeeb/40"
      }`}
    >
      <span
        className={`flex h-[66px] w-[66px] shrink-0 items-center justify-center overflow-hidden rounded-2xl text-[#5607a8] ${CATEGORY_CARD_GRADIENT}`}
      >
        {iconName ? (
          <CategoryBrandIcon name={iconName} className="h-[44%] w-[44%]" />
        ) : showImage ? (
          <Image
            src={item.image}
            alt={label}
            width={66}
            height={66}
            className="h-[72%] w-[72%] object-contain"
            onError={() => setImgError(true)}
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-2xl" aria-hidden>
            {item.emoji}
          </span>
        )}
      </span>
      <span className="min-w-0 truncate text-[15.5px] font-semibold text-[#1e1a28]">
        {label}
      </span>
    </Link>
  );
}

export function ShopTypeScroller({
  locale,
  shopTypes = [],
  active,
}: {
  locale: string;
  shopTypes?: ShopTypeRow[];
  active?: string;
}) {
  const ar = locale === "ar";
  const scrollRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [canScrollStart, setCanScrollStart] = useState(false);
  const [canScrollEnd, setCanScrollEnd] = useState(false);

  const items = resolveShopTypeCarouselItems(shopTypes);
  const sectionTitle = ar ? "تسوق حسب القسم" : "Shop by category";
  const canToggle = items.length > 8;

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const pos = Math.abs(el.scrollLeft);
    setCanScrollStart(pos > 8);
    setCanScrollEnd(max > 8 && pos < max - 8);
  }, []);

  useEffect(() => {
    if (expanded) return;
    updateScrollState();
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(updateScrollState);
    ro.observe(el);
    return () => ro.disconnect();
  }, [updateScrollState, items.length, expanded]);

  const scrollBy = (dir: "start" | "end") => {
    const el = scrollRef.current;
    if (!el) return;
    const amount = el.clientWidth * 0.75;
    const delta = dir === "end" ? amount : -amount;
    el.scrollBy({ left: ar ? -delta : delta, behavior: "smooth" });
  };

  return (
    <section className="w-full" aria-label={sectionTitle}>
      <div className="mb-3 flex items-end justify-between gap-3 px-1">
        <h2 className={homeSectionTitle}>{sectionTitle}</h2>
        {canToggle ? (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="flex shrink-0 items-center gap-1 text-sm font-bold text-ajeeb transition-colors hover:text-ajeeb-deep md:hidden"
          >
            {expanded
              ? ar
                ? "عرض أقل"
                : "Show less"
              : ar
                ? "عرض الكل"
                : "See all"}
            <ChevronIcon
              className={`h-3.5 w-3.5 transition-transform rtl:rotate-180 ${
                expanded ? "rotate-90 rtl:-rotate-90" : ""
              }`}
            />
          </button>
        ) : null}
      </div>

      {/* Mobile: horizontal scroll row (or expanded grid) */}
      <div className="relative md:hidden">
        {!expanded && canScrollStart && (
          <button
            type="button"
            aria-label={ar ? "التمرير للخلف" : "Scroll back"}
            onClick={() => scrollBy("start")}
            className="absolute start-0 top-8 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-ajeeb-border/60 bg-white/95 text-ajeeb shadow-md backdrop-blur-sm transition hover:bg-ajeeb-lavender md:flex ltr:rotate-180"
          >
            <ChevronIcon className="h-5 w-5" />
          </button>
        )}
        {!expanded && canScrollEnd && (
          <button
            type="button"
            aria-label={ar ? "التمرير للأمام" : "Scroll forward"}
            onClick={() => scrollBy("end")}
            className="absolute end-0 top-8 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-ajeeb-border/60 bg-white/95 text-ajeeb shadow-md backdrop-blur-sm transition hover:bg-ajeeb-lavender md:flex rtl:rotate-180"
          >
            <ChevronIcon className="h-5 w-5" />
          </button>
        )}

        <div
          ref={scrollRef}
          onScroll={expanded ? undefined : updateScrollState}
          className={
            expanded
              ? "grid grid-cols-4 gap-x-3 gap-y-4 px-1 sm:grid-cols-5"
              : "-mx-3 flex items-start gap-3 overflow-x-auto ps-4 pe-3 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          }
          style={expanded ? undefined : { scrollSnapType: "x mandatory" }}
        >
          {items.map((item) => (
            <ShopTypeCard
              key={item.id}
              locale={locale}
              item={item}
              isActive={active != null && item.slug === active}
              expanded={expanded}
            />
          ))}
        </div>
      </div>

      {/* Desktop: static 4-col card grid, no scroller/expand needed */}
      <div className="hidden md:grid md:grid-cols-4 md:gap-4">
        {items.map((item) => (
          <ShopTypeDesktopCard
            key={item.id}
            locale={locale}
            item={item}
            isActive={active != null && item.slug === active}
          />
        ))}
      </div>
    </section>
  );
}
