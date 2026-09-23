import Link from "next/link";
import type {
  StoreCategoryTileId,
  StoreCategoryTileWithHref,
} from "@/lib/store-category-assets";

export function StoreCategoryGrid({
  locale,
  tiles,
  activeId,
  allHref,
}: {
  locale: string;
  tiles: StoreCategoryTileWithHref[];
  activeId?: StoreCategoryTileId | null;
  /** Link back to the store home (unfiltered) — the "All" chip. */
  allHref: string;
}) {
  const ar = locale === "ar";
  const isAllActive = !activeId;

  const chips: { id: StoreCategoryTileId | null; label: string; href: string }[] = [
    { id: null, label: ar ? "الكل" : "All", href: allHref },
    ...tiles.map((tile) => ({
      id: tile.id,
      label: ar ? tile.name_ar : tile.name_en,
      href: tile.href,
    })),
  ];

  return (
    <nav
      aria-label={ar ? "أقسام المتجر" : "Store categories"}
      className="sticky top-[60px] z-20 -mx-3 bg-white px-3 pb-2 pt-1 md:static md:mx-0 md:w-[220px] md:shrink-0 md:bg-transparent md:p-0"
    >
      {/* Mobile: horizontal chip scroller */}
      <div className="flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] md:hidden [&::-webkit-scrollbar]:hidden">
        {chips.map((chip) => {
          const active = chip.id === null ? isAllActive : activeId === chip.id;
          return (
            <Link
              key={chip.id ?? "all"}
              href={chip.href}
              className={`inline-flex min-h-[34px] shrink-0 items-center rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors touch-manipulation ${
                active
                  ? "border-ajeeb bg-ajeeb text-white shadow-sm"
                  : "border-ajeeb-border/70 bg-white text-ajeeb-text hover:border-ajeeb/30 hover:bg-ajeeb-lavender/40"
              }`}
              aria-current={active ? "page" : undefined}
            >
              {chip.label}
            </Link>
          );
        })}
      </div>

      {/* Desktop: sticky vertical sidebar list */}
      <div className="hidden md:sticky md:top-24 md:flex md:flex-col md:gap-1">
        {chips.map((chip) => {
          const active = chip.id === null ? isAllActive : activeId === chip.id;
          return (
            <Link
              key={chip.id ?? "all"}
              href={chip.href}
              className={`rounded-xl px-3.5 py-2.5 text-start text-sm font-bold transition-colors ${
                active
                  ? "bg-ajeeb-lavender text-ajeeb"
                  : "text-ajeeb-text hover:bg-ajeeb-lavender/50"
              }`}
              aria-current={active ? "page" : undefined}
            >
              {chip.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
