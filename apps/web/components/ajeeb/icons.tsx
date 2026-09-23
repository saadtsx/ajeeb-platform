/** Utility stroke icons. Brand nav/category/trust → `icons/brand/*` + `brand-icon.tsx`. */
type IconProps = { className?: string };
type HomeIconProps = IconProps & { filled?: boolean };

const base = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function HomeIcon({ className, filled = false }: HomeIconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      {filled ? (
        <>
          <path
            d="m3.5 10.3 8.5-7 8.5 7v9.2a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-9.2Z"
            fill="currentColor"
            stroke="none"
          />
          <path d="M9.5 20.5V15h5v5.5" className="text-white" />
        </>
      ) : (
        <>
          <path d="m3.5 10.3 8.5-7 8.5 7v9.2a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-9.2Z" />
          <path d="M9.5 20.5V15h5v5.5" />
        </>
      )}
    </svg>
  );
}

export function PinIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <path d="M12 21s-7-5.5-7-11a7 7 0 1 1 14 0c0 5.5-7 11-7 11Z" />
      <circle cx="12" cy="10" r="2.6" />
    </svg>
  );
}

export function SearchIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.2-3.2" />
    </svg>
  );
}

export function StoreIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <path d="M4 10v9a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-9" />
      <path d="M3.5 6.5 5 4h14l1.5 2.5a2.5 2.5 0 0 1-4.9.9 2.5 2.5 0 0 1-4.8 0 2.5 2.5 0 0 1-4.8 0 2.5 2.5 0 0 1-4.5-.9Z" />
      <path d="M9 20v-5h6v5" />
    </svg>
  );
}

export function OrdersIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <rect x="5" y="3.5" width="14" height="17" rx="2" />
      <path d="M9 8h6M9 12h6M9 16h4" />
    </svg>
  );
}

export function CartIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <path d="M3 4h2l2.4 11.2a1.5 1.5 0 0 0 1.5 1.2h7.9a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6" />
      <circle cx="10" cy="20" r="1.4" />
      <circle cx="17" cy="20" r="1.4" />
    </svg>
  );
}

export function UserIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <circle cx="12" cy="8" r="3.6" />
      <path d="M5 20c.8-3.4 3.6-5.2 7-5.2s6.2 1.8 7 5.2" />
    </svg>
  );
}

export function ChevronDownIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <path d="m6 9.5 6 6 6-6" />
    </svg>
  );
}

export function ChevronIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <path d="m9 5 7 7-7 7" />
    </svg>
  );
}

export function ArrowIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <path d="M4 12h16m-6-6 6 6-6 6" />
    </svg>
  );
}

export function PlusBadgeIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}

export function FireIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <path d="M12 3s2.4 2.8 2.6 5.4c0 1.2-.4 2.2-1.2 3 1.5-.3 3.6-1.8 3.6-4.2 1.8 2.2 3 4.6 3 7.2a8 8 0 1 1-16 0c0-3.6 2.4-6.4 8-11.4Z" />
    </svg>
  );
}

export function ClockIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4.4L15 14" />
    </svg>
  );
}

export function CloseIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <path d="M7 7l10 10M17 7 7 17" />
    </svg>
  );
}

export function FilterIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <path d="M4 6h16M7 12h10M10 18h4" />
      <circle cx="17" cy="6" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="7" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="14" cy="18" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function StarIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <path d="m12 3.8 2.35 4.76 5.25.76-3.8 3.71.9 5.23L12 15.9l-4.7 2.47.9-5.23-3.8-3.71 5.25-.76L12 3.8Z" />
    </svg>
  );
}

export function LightningIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <path d="M13 2 4 14h7l-1 8 10-14h-7l0-6Z" />
    </svg>
  );
}

export function BicycleIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <circle cx="6.5" cy="17.5" r="3" />
      <circle cx="17.5" cy="17.5" r="3" />
      <path d="M6.5 14.5 10 8h4l2 3.5M14 8l3.5 6.5M10 8l2.5 6.5" />
    </svg>
  );
}

export function BagIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <path d="M6 8h12l-.8 11.2a2 2 0 0 1-2 1.8H8.8a2 2 0 0 1-2-1.8L6 8Z" />
      <path d="M9 8V7a3 3 0 0 1 6 0v1" />
    </svg>
  );
}

export function CashIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <rect x="3" y="6.5" width="18" height="11" rx="2" />
      <circle cx="12" cy="12" r="2.2" />
      <path d="M7 9.5h.01M17 14.5h.01" />
    </svg>
  );
}

export function PosIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <rect x="5" y="3.5" width="14" height="17" rx="2" />
      <path d="M8.5 3.5V2.2a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1V3.5" />
      <rect x="7.5" y="7.5" width="9" height="4.5" rx="0.6" />
      <path d="M8 15.5h.01M12 15.5h.01M16 15.5h.01M8 18h.01M12 18h.01M16 18h.01" />
    </svg>
  );
}

export function ClockOutlineIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  );
}

export function CheckIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <path d="M6.5 12.5 10 16l7.5-8" />
    </svg>
  );
}

export function PhoneIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <path d="M8.5 4.2c.4-.9 1.3-1.4 2.3-1.2l2 .4c1 .2 1.7 1 1.7 2v1.4c0 .6-.3 1.1-.8 1.4l-1.2.7c1.2 2.4 3.2 4.4 5.6 5.6l.7-1.2c.3-.5.8-.8 1.4-.8H21c1 0 1.8.7 2 1.7l.4 2c.2 1-.3 1.9-1.2 2.3-1.2.6-2.5.9-3.9.9-5.8 0-10.5-4.7-10.5-10.5 0-1.4.3-2.7.9-3.9Z" />
    </svg>
  );
}

export function LogoutIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <path d="M10 4.5H7.5A2 2 0 0 0 5.5 6.5v11A2 2 0 0 0 7.5 19.5H10" />
      <path d="M10 12h9m-3.5-3.5L19.5 12l-3.5 3.5" />
    </svg>
  );
}

export function LocateIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <circle cx="12" cy="12" r="3" />
      <circle cx="12" cy="12" r="7.5" />
      <path d="M12 3.5v2.5M12 18v2.5M3.5 12h2.5M18 12h2.5" />
    </svg>
  );
}

/** Auth role icons — subtle dimensional back layer + stroke foreground. */
export function AuthRoleCustomerIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <g opacity={0.22} transform="translate(0.6 0.9)">
        <path
          d="M6.6 8.6h12l-.8 11.2a2 2 0 0 1-2 1.8H9.4a2 2 0 0 1-2-1.8L6.6 8.6Z"
          fill="currentColor"
          stroke="none"
        />
        <path
          d="M9.6 8.6V7.6a3 3 0 0 1 6 0v1"
          fill="currentColor"
          stroke="none"
        />
      </g>
      <path d="M6 8h12l-.8 11.2a2 2 0 0 1-2 1.8H8.8a2 2 0 0 1-2-1.8L6 8Z" {...base} />
      <path d="M9 8V7a3 3 0 0 1 6 0v1" {...base} />
    </svg>
  );
}

export function AuthRoleMerchantIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <g opacity={0.22} transform="translate(0.6 0.9)">
        <path
          d="M4.6 10.6v9a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-9"
          fill="currentColor"
          stroke="none"
        />
        <path
          d="M4.1 7.1 5.6 4.6h14l1.5 2.5a2.5 2.5 0 0 1-4.9.9 2.5 2.5 0 0 1-4.8 0 2.5 2.5 0 0 1-4.8 0 2.5 2.5 0 0 1-4.5-.9Z"
          fill="currentColor"
          stroke="none"
        />
      </g>
      <path d="M4 10v9a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-9" {...base} />
      <path
        d="M3.5 6.5 5 4h14l1.5 2.5a2.5 2.5 0 0 1-4.9.9 2.5 2.5 0 0 1-4.8 0 2.5 2.5 0 0 1-4.8 0 2.5 2.5 0 0 1-4.5-.9Z"
        {...base}
      />
      <path d="M9 20v-5h6v5" {...base} />
    </svg>
  );
}

export function AuthRoleDriverIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <g opacity={0.22} transform="translate(0.55 0.8)">
        <circle cx="7.2" cy="18" r="2.7" fill="currentColor" stroke="none" />
        <circle cx="17.8" cy="18" r="2.7" fill="currentColor" stroke="none" />
        <path
          d="M5.4 9.2h6.4v4.4H5.4z"
          fill="currentColor"
          stroke="none"
        />
      </g>
      <circle cx="6.6" cy="17.4" r="2.7" {...base} />
      <circle cx="17.2" cy="17.4" r="2.7" {...base} />
      <path d="M6.6 17.4h6.2" {...base} />
      <path d="M4.8 8.4h6.6a1 1 0 0 1 1 1v3.6H4.8V8.4Z" {...base} />
      <path d="M12.4 13.2 14.6 17.4" {...base} />
      <path d="M12.8 17.4 16 10.2h3.2" {...base} />
    </svg>
  );
}

export function ShieldLockIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} {...base}>
      <path d="M12 3.5 19 6.5V12c0 4.2-3 7.8-7 8.5-4-.7-7-4.3-7-8.5V6.5l7-3Z" />
      <path d="M10 12.2 11.6 14 15 10.5" />
    </svg>
  );
}

/** Solid-fill glyphs for category chips (flat icon style, not outline). */
export function BasketSolidIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" stroke="none">
      <path d="M7 2.3a1 1 0 0 1 1.4.2L11 6h2l2.6-3.5a1 1 0 1 1 1.6 1.2L15.3 6H19a1 1 0 0 1 1 1.2l-.4 2H4.4L4 7.2A1 1 0 0 1 5 6h3.7L6.8 3.5a1 1 0 0 1 .2-1.2Z" />
      <path d="M4.7 11h14.6l-1.1 8.3a2 2 0 0 1-2 1.7H7.8a2 2 0 0 1-2-1.7L4.7 11Z" />
    </svg>
  );
}

export function FruitSolidIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" stroke="none">
      <path d="M12.3 4.6c.3-1 1.1-1.8 2.1-2.2.2.9-.1 1.9-.7 2.6-.6.7-1.5 1-2.3.9.1-.5.4-1 .9-1.3Z" />
      <circle cx="8.3" cy="14.2" r="5" />
      <circle cx="15.8" cy="14.6" r="4.4" />
    </svg>
  );
}

export function DairyCartonSolidIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" stroke="none">
      <path d="M8 2h8v3.2l1.6 1.8v13a1 1 0 0 1-1 1H7.4a1 1 0 0 1-1-1v-13L8 5.2V2Z" />
      <path
        d="M9.4 3.4h5.2v1.4H9.4z"
        fill="#fff"
        opacity=".55"
      />
    </svg>
  );
}

export function BreadSolidIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" stroke="none">
      <path d="M12 3.2c4 0 7.2 2.5 7.2 6.8 0 .6-.1 1.1-.3 1.6H5.1c-.2-.5-.3-1-.3-1.6 0-4.3 3.2-6.8 7.2-6.8Z" />
      <path d="M4.4 13.2h15.2c.3 0 .5.3.4.6l-.7 2.6a3 3 0 0 1-2.9 2.2H7.6a3 3 0 0 1-2.9-2.2l-.7-2.6c-.1-.3.1-.6.4-.6Z" />
      <path
        d="M8 8h.01M12 7.4h.01M16 8h.01"
        stroke="#fff"
        strokeWidth={1.6}
        strokeLinecap="round"
        opacity=".6"
      />
    </svg>
  );
}

export function WaterDropSolidIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" stroke="none">
      <path d="M12 2.5c2.8 3.6 6.2 8 6.2 11.7a6.2 6.2 0 1 1-12.4 0c0-3.7 3.4-8.1 6.2-11.7Z" />
    </svg>
  );
}

export function MeatSolidIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" stroke="none">
      <path d="M8.6 3.4c3.6-1.4 8.4-.2 10.4 3.4 2.2 4-1.7 8.5-5.9 8.5-1 0-1.9-.2-2.7-.6l-3 3a2 2 0 1 1-2.8-2.8l3-3a6.6 6.6 0 0 1-.6-2.8c0-2.6 1.6-4.7 1.6-7.7Z" />
      <circle cx="14.2" cy="8.6" r="1.5" fill="#fff" opacity=".55" />
    </svg>
  );
}

export function SnackSolidIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" stroke="none">
      <path d="M7.6 2.6h8.8l1.4 3.6-2 13.4a2 2 0 0 1-2 1.7h-3.6a2 2 0 0 1-2-1.7l-2-13.4 1.4-3.6Z" />
      <path
        d="M8.4 8.2h7.2M7.9 12h8.2M8.6 15.8h6.8"
        stroke="#fff"
        strokeWidth={1.4}
        strokeLinecap="round"
        opacity=".55"
      />
    </svg>
  );
}

export function DrinksSolidIcon({ className }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" stroke="none">
      <path d="M7 3h10l-.9 5.4L15 21a1 1 0 0 1-1 .9H10a1 1 0 0 1-1-.9L7.9 8.4 7 3Z" />
      <path d="M6.6 6.6h10.8" stroke="#fff" strokeWidth={1.4} opacity=".6" />
    </svg>
  );
}
