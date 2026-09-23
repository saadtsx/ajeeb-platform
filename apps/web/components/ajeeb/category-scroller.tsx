"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronIcon } from "./icons";
import { homeSectionTitle } from "@/lib/home-layout";
import {
  resolveCategoryCarouselItems,
  type CategoryCarouselItem,
  type SupabaseCategoryRow,
} from "@/lib/category-assets";

export type CategoryRow = SupabaseCategoryRow;

function CategoryCard({
  locale,
  item,
  isActive,
}: {
  locale: string;
  item: CategoryCarouselItem;
  isActive: boolean;
}) {
  const ar = locale === "ar";
  const label = ar ? item.name_ar : item.name_en;
  const [imgError, setImgError] = useState(false);
  const href =
    isActive
      ? `/${locale}/stores`
      : `/${locale}/stores?category=${item.slug}`;

  const showImage = item.image && !imgError;

  return (
    <Link
      href={href}
      className="group flex w-[68px] shrink-0 snap-start flex-col items-center gap-1.5 sm:w-[84px]"
    >
      <span
        className={`relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-full bg-[#F3EEF9] transition-shadow duration-200 ${
          isActive
            ? "ring-2 ring-ajeeb shadow-[0_6px_18px_rgba(108,43,217,0.16)]"
            : "ring-1 ring-[#E8DFF6]"
        }`}
      >
        {showImage ? (
          <Image
            src={item.image!}
            alt={label}
            width={96}
            height={96}
            className="h-[72%] w-[72%] object-contain"
            onError={() => setImgError(true)}
          />
        ) : (
          <span className="h-10 w-10 rounded-full bg-white/80" aria-hidden />
        )}
      </span>
      <span className="line-clamp-2 w-full px-0.5 text-center text-[11px] font-semibold leading-snug text-ajeeb-text">
        {label}
      </span>
    </Link>
  );
}

export function CategoryScroller({
  locale,
  categories = [],
  active,
  title,
}: {
  locale: string;
  categories?: CategoryRow[];
  active?: string;
  title?: "shop" | "search";
}) {
  const ar = locale === "ar";
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollStart, setCanScrollStart] = useState(false);
  const [canScrollEnd, setCanScrollEnd] = useState(false);

  const items = resolveCategoryCarouselItems(categories);

  const sectionTitle =
    title === "search"
      ? ar
        ? "ابحث حسب التصنيف"
        : "Search by category"
      : ar
        ? "تسوق حسب التصنيف"
        : "Shop by category";

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const pos = Math.abs(el.scrollLeft);
    setCanScrollStart(pos > 8);
    setCanScrollEnd(max > 8 && pos < max - 8);
  }, []);

  useEffect(() => {
    updateScrollState();
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(updateScrollState);
    ro.observe(el);
    return () => ro.disconnect();
  }, [updateScrollState, items.length]);

  const scrollBy = (dir: "start" | "end") => {
    const el = scrollRef.current;
    if (!el) return;
    const amount = el.clientWidth * 0.75;
    const delta = dir === "end" ? amount : -amount;
    el.scrollBy({ left: ar ? -delta : delta, behavior: "smooth" });
  };

  return (
    <section className="w-full" aria-label={ar ? "التصنيفات" : "Categories"}>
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

      <div className="relative">
        {canScrollStart && (
          <button
            type="button"
            aria-label={ar ? "التمرير للخلف" : "Scroll back"}
            onClick={() => scrollBy("start")}
            className="absolute start-0 top-[48px] z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-ajeeb-border/60 bg-white/95 text-ajeeb shadow-md backdrop-blur-sm transition hover:bg-ajeeb-lavender md:flex ltr:rotate-180"
          >
            <ChevronIcon className="h-5 w-5" />
          </button>
        )}
        {canScrollEnd && (
          <button
            type="button"
            aria-label={ar ? "التمرير للأمام" : "Scroll forward"}
            onClick={() => scrollBy("end")}
            className="absolute end-0 top-[48px] z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-ajeeb-border/60 bg-white/95 text-ajeeb shadow-md backdrop-blur-sm transition hover:bg-ajeeb-lavender md:flex rtl:rotate-180"
          >
            <ChevronIcon className="h-5 w-5" />
          </button>
        )}

        <div
          ref={scrollRef}
          onScroll={updateScrollState}
          className="-mx-3 flex items-start gap-1 overflow-x-auto ps-4 pe-3 pb-1 [scrollbar-width:none] sm:mx-0 sm:gap-4 sm:px-1 md:gap-5 [&::-webkit-scrollbar]:hidden"
          style={{ scrollSnapType: "x mandatory" }}
        >
          {items.map((item) => (
            <CategoryCard
              key={item.id}
              locale={locale}
              item={item}
              isActive={active != null && item.slug === active}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
