"use client";

import { useTranslations } from "next-intl";
import { StarIcon, LightningIcon, PinIcon, CashIcon } from "./icons";

export type StoreFilterMode =
  | "all"
  | "relevant"
  | "open"
  | "nearest"
  | "fastest"
  | "lowestFee"
  | "topRated";

export function StoreFilterChips({
  value,
  onChange,
  includeAll = false,
  includeRelevant = false,
}: {
  value: StoreFilterMode;
  onChange: (mode: StoreFilterMode) => void;
  includeAll?: boolean;
  /** Shows a "Most relevant" chip first — for pages with a real, data-driven
   * default order (e.g. category discovery ranked by matching-product
   * count) so the customer can switch back to it after sorting. */
  includeRelevant?: boolean;
}) {
  const t = useTranslations("home");

  const chips: {
    id: StoreFilterMode;
    label: string;
    icon?: React.ReactNode;
  }[] = [
    ...(includeAll
      ? [{ id: "all" as const, label: t("filterAll") }]
      : []),
    ...(includeRelevant
      ? [{ id: "relevant" as const, label: t("filterRelevant") }]
      : []),
    {
      id: "nearest",
      label: t("filterNearest"),
      icon: <PinIcon className="h-3.5 w-3.5 shrink-0 text-ajeeb-muted" />,
    },
    {
      id: "fastest",
      label: t("filterFastest"),
      icon: <LightningIcon className="h-3.5 w-3.5 shrink-0 text-ajeeb-muted" />,
    },
    {
      id: "lowestFee",
      label: t("filterLowestFee"),
      icon: <CashIcon className="h-3.5 w-3.5 shrink-0 text-ajeeb-muted" />,
    },
    {
      id: "open",
      label: t("filterOpenNow"),
      icon: (
        <span
          className="h-1.5 w-1.5 shrink-0 rounded-full bg-ajeeb-green"
          aria-hidden
        />
      ),
    },
    {
      id: "topRated",
      label: t("filterTopRated"),
      icon: <StarIcon className="h-3.5 w-3.5 shrink-0 text-ajeeb-muted" />,
    },
  ];

  return (
    <div
      className="mb-2 flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      role="group"
      aria-label={t("storeFiltersLabel")}
    >
      {chips.map((chip) => {
        const active = value === chip.id;
        return (
          <button
            key={chip.id}
            type="button"
            onClick={() => onChange(chip.id)}
            className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-colors touch-manipulation ${
              active
                ? "border-ajeeb/30 bg-ajeeb-lavender text-ajeeb-text shadow-sm"
                : "border-ajeeb-border/70 bg-white text-ajeeb-muted hover:border-ajeeb/20 hover:bg-ajeeb-lavender/40"
            }`}
            aria-pressed={active}
          >
            {chip.icon}
            <span>{chip.label}</span>
          </button>
        );
      })}
    </div>
  );
}
