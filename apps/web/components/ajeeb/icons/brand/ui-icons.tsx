import { Accent, BrandSvg } from "./icon-base";

export function LocationPinBrandIcon({ className }: { className?: string }) {
  return (
    <BrandSvg className={className}>
      <path
        d="M12 21s-6.5-5.2-6.5-10a6.5 6.5 0 1 1 13 0c0 4.8-6.5 10-6.5 10Z"
        fill="currentColor"
      />
      <circle cx="12" cy="11" r="2.5" fill="#fff" opacity={0.9} />
      <Accent d="M12 8.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z" />
    </BrandSvg>
  );
}

export function OffersPercentBrandIcon({ className }: { className?: string }) {
  return (
    <BrandSvg className={className}>
      <Accent d="M4 6.4A2.4 2.4 0 0 1 6.4 4h8.9c.64 0 1.25.25 1.7.7l3.3 3.3c.45.45.7 1.06.7 1.7v3.9c0 .64-.25 1.25-.7 1.7l-6.4 6.4a2.4 2.4 0 0 1-3.4 0l-6.4-6.4A2.4 2.4 0 0 1 4 13.9V6.4Z" />
      <circle cx="8.3" cy="8.3" r="7.2" fill="none" />
      <path
        d="M9.4 8.6a1.4 1.4 0 1 1-2.8 0 1.4 1.4 0 0 1 2.8 0Z"
        fill="currentColor"
      />
      <path
        d="M17.4 16.6a1.4 1.4 0 1 1-2.8 0 1.4 1.4 0 0 1 2.8 0Z"
        fill="currentColor"
      />
      <path
        d="M16.6 7.4 7.4 16.6"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
      />
      <circle cx="17.3" cy="6.7" r="1" fill="currentColor" opacity={0.6} />
    </BrandSvg>
  );
}
