import type { CategoryBrandIconName } from "@/lib/icon-assets";
import { Accent, BrandSvg } from "./icon-base";

type CatProps = { className?: string };

export function CategoryBasketIcon({ className }: CatProps) {
  return (
    <BrandSvg className={className}>
      <path
        d="M7 9.5c0-2 1.6-3.5 3.5-3.5H13c1.9 0 3.5 1.5 3.5 3.5"
        stroke="currentColor"
        strokeWidth={1.5}
        fill="none"
      />
      <path d="M5.5 9.5h13l-1.1 7.5a1.2 1.2 0 0 1-1.2 1H7.3a1.2 1.2 0 0 1-1.2-1L5.5 9.5Z" fill="currentColor" />
      <Accent d="M6.5 13h11v1.2H6.5V13Zm0 2.2h11v1.2H6.5v-1.2Z" />
    </BrandSvg>
  );
}

export function CategoryFruitIcon({ className }: CatProps) {
  return (
    <BrandSvg className={className}>
      <path d="M12 20.5c3.5 0 6-2.8 6-6.2S14.8 7 12 7s-6 2.8-6 7.3 2.5 6.2 6 6.2Z" fill="currentColor" />
      <Accent d="M12 7c0-2.5 1.5-4.5 3.5-5-1 2-2.5 3.5-4 4.5C10.5 6 11 6.5 12 7Z" />
      <path d="M15 4.5c.5 1.2.2 2.5-.8 3.2" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" opacity={0.6} />
    </BrandSvg>
  );
}

export function CategoryDairyIcon({ className }: CatProps) {
  return (
    <BrandSvg className={className}>
      <path d="M9.5 5.5h5v2.5H9.5V5.5Z" fill="currentColor" />
      <path d="M8.5 8h7l-1 11.5a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1L8.5 8Z" fill="currentColor" />
      <Accent d="M9 12h6v1.5H9V12Zm0 2.5h6V16H9v-1.5Z" />
    </BrandSvg>
  );
}

export function CategoryBreadIcon({ className }: CatProps) {
  return (
    <BrandSvg className={className}>
      <ellipse cx="12" cy="15" rx="7" ry="3.5" fill="currentColor" />
      <Accent d="M7.5 13.5c2-2 4.5-2.5 7.5-1.5 1.5.5 2.5 1.2 3 2v-1c-.8-2-3-3.5-6-3.5S7 11 6.5 13v.5Z" />
      <ellipse cx="12" cy="11.5" rx="6" ry="2.8" fill="currentColor" opacity={0.55} />
    </BrandSvg>
  );
}

export function CategoryMeatIcon({ className }: CatProps) {
  return (
    <BrandSvg className={className}>
      <path d="M6 16.5c0-4 2.5-7 6-7s6 3 6 7H6Z" fill="currentColor" />
      <circle cx="9" cy="12" r="2" fill="currentColor" opacity={0.45} />
      <Accent d="M14 9.5c1.5 1 2.5 2.8 2.5 4.5H15c0-2-1-3.5-2.5-4.5Z" />
    </BrandSvg>
  );
}

export function CategoryWaterIcon({ className }: CatProps) {
  return (
    <BrandSvg className={className}>
      <path d="M9.5 4.5h5l1.5 14a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1l1.5-14Z" fill="currentColor" />
      <Accent d="M10 8h4v8h-4V8Z" />
      <path d="M9.5 4.5h5v2h-5v-2Z" fill="currentColor" opacity={0.5} />
    </BrandSvg>
  );
}

export function CategorySnackIcon({ className }: CatProps) {
  return (
    <BrandSvg className={className}>
      <path d="M7.5 6.5h9l2 12.5a1 1 0 0 1-1 1H6.5a1 1 0 0 1-1-1l2-12.5Z" fill="currentColor" />
      <Accent d="M8 10h8l-.5 2H8.5L8 10Zm.8 4h6.4l-.4 2H9.2l-.4-2Z" />
      <path d="M7.5 6.5 9 4.5h6l1.5 2" stroke="currentColor" strokeWidth={1.4} strokeLinejoin="round" />
    </BrandSvg>
  );
}

export function CategoryDrinksIcon({ className }: CatProps) {
  return (
    <BrandSvg className={className}>
      <path d="M8.5 7h7l-1.5 11a1.2 1.2 0 0 1-1.2 1h-1.6a1.2 1.2 0 0 1-1.2-1L8.5 7Z" fill="currentColor" />
      <Accent d="M9.5 10h5v1.5h-5V10Zm0 2.5h5V14h-5v-1.5Z" />
      <path d="M14.5 5.5c0 1.5-1 2.5-2.5 2.5" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" opacity={0.55} />
    </BrandSvg>
  );
}

export function CategoryHouseholdIcon({ className }: CatProps) {
  return (
    <BrandSvg className={className}>
      <path d="M6 11.5 12 6l6 5.5" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M7.5 10.5V18a1 1 0 0 0 1 1H15.5a1 1 0 0 0 1-1v-7.5" fill="currentColor" />
      <Accent d="M10 19v-4h4v4h-4Z" />
    </BrandSvg>
  );
}

const CATEGORY_MAP = {
  basket: CategoryBasketIcon,
  fruit: CategoryFruitIcon,
  dairy: CategoryDairyIcon,
  bread: CategoryBreadIcon,
  meat: CategoryMeatIcon,
  water: CategoryWaterIcon,
  snack: CategorySnackIcon,
  drinks: CategoryDrinksIcon,
  household: CategoryHouseholdIcon,
} as const;

export function CategoryBrandIcon({
  name,
  className,
}: {
  name: CategoryBrandIconName;
  className?: string;
}) {
  const Icon = CATEGORY_MAP[name];
  return <Icon className={className} />;
}
