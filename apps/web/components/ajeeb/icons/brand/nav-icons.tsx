import type { BrandIconProps } from "./icon-base";
import { Accent, BrandSvg } from "./icon-base";
import type { NavBrandIconName } from "@/lib/icon-assets";

export function NavHomeIcon({ className, filled = false }: BrandIconProps) {
  return (
    <BrandSvg className={className}>
      {filled ? (
        <>
          <path
            d="M4.5 10.2 12 4l7.5 6.2v9.3a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4.5 19.5v-9.3Z"
            fill="currentColor"
          />
          <path d="M9.5 20.5V14h5v6.5" fill="#fff" opacity={0.9} />
        </>
      ) : (
        <>
          <path
            d="M4.5 10.2 12 4l7.5 6.2v9.3a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 4.5 19.5v-9.3Z"
            stroke="currentColor"
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <path d="M9.5 20.5V14h5v6.5" stroke="currentColor" strokeWidth={1.6} />
        </>
      )}
    </BrandSvg>
  );
}

export function NavStoresIcon({ className, filled = false }: BrandIconProps) {
  return (
    <BrandSvg className={className}>
      <path
        d="M5 10.5V19h14v-8.5"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={filled ? 0 : 1.6}
        strokeLinejoin="round"
      />
      <path
        d="M4 10.5h16l-1.4-3.2a1 1 0 0 0-.9-.6H6.3a1 1 0 0 0-.9.6L4 10.5Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={filled ? 0 : 1.6}
        strokeLinejoin="round"
      />
      <Accent d="M4 10.5h16v2H4v-2Z" />
      <path
        d="M9.5 19v-4.5h5V19"
        fill={filled ? "#fff" : "none"}
        stroke={filled ? "none" : "currentColor"}
        strokeWidth={1.6}
        opacity={filled ? 0.85 : 1}
      />
      <circle cx="9" cy="14" r="1" fill="currentColor" opacity={filled ? 0.5 : 0.7} />
    </BrandSvg>
  );
}

export function NavCartIcon({ className, filled = false }: BrandIconProps) {
  return (
    <BrandSvg className={className}>
      <path
        d="M7 9.5c0-2.2 1.8-4 4-4s4 1.8 4 4"
        stroke="currentColor"
        strokeWidth={1.6}
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M5.5 9.5h13l-1.2 8.2a1.5 1.5 0 0 1-1.48 1.3H7.98a1.5 1.5 0 0 1-1.48-1.3L5.5 9.5Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={filled ? 0 : 1.6}
        strokeLinejoin="round"
      />
      <Accent d="M6.5 13h11v1.5H6.5V13Zm0 2.5h11V17H6.5v-1.5Z" />
      <path
        d="M5.5 9.5h13"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
      />
    </BrandSvg>
  );
}

export function NavOrdersIcon({ className, filled = false }: BrandIconProps) {
  return (
    <BrandSvg className={className}>
      <path
        d="M7 4.5h10a1.5 1.5 0 0 1 1.5 1.5v13a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19.5V6A1.5 1.5 0 0 1 7 4.5Z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={filled ? 0 : 1.6}
      />
      <path d="M8.5 9h7M8.5 12.5h7M8.5 16h4.5" stroke={filled ? "#fff" : "currentColor"} strokeWidth={1.4} strokeLinecap="round" opacity={filled ? 0.9 : 1} />
      <path d="M15.5 16.5 17 18l2.5-3" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
    </BrandSvg>
  );
}

export function NavProfileIcon({ className, filled = false }: BrandIconProps) {
  return (
    <BrandSvg className={className}>
      <circle
        cx="12"
        cy="8.5"
        r="3.2"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={filled ? 0 : 1.6}
      />
      <path
        d="M5.5 19.5c.9-3.2 3.4-5 6.5-5s5.6 1.8 6.5 5"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth={filled ? 0 : 1.6}
        strokeLinecap="round"
      />
      {filled ? <Accent d="M5.5 19.5h13v1H5.5v-1Z" /> : null}
    </BrandSvg>
  );
}

const NAV_MAP = {
  home: NavHomeIcon,
  stores: NavStoresIcon,
  cart: NavCartIcon,
  orders: NavOrdersIcon,
  profile: NavProfileIcon,
} as const;

export function NavBrandIcon({
  name,
  className,
  filled = false,
}: {
  name: NavBrandIconName;
  className?: string;
  filled?: boolean;
}) {
  const Icon = NAV_MAP[name];
  return <Icon className={className} filled={filled} />;
}
