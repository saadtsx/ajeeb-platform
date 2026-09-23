import type { TrustBrandIconName } from "@/lib/icon-assets";
import { Accent, BrandSvg } from "./icon-base";

type TrustProps = { className?: string };

export function TrustFastDeliveryIcon({ className }: TrustProps) {
  return (
    <BrandSvg className={className}>
      <circle cx="7" cy="17" r="2.2" fill="currentColor" />
      <circle cx="16.5" cy="17" r="2.2" fill="currentColor" />
      <path d="M7 14.5h5l2-4h3.5l1.5 4H16.5" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" fill="none" />
      <rect x="11" y="8" width="4" height="3" rx="0.6" fill="currentColor" />
      <Accent d="M12.5 5.5h2v2.5h-2V5.5Z" />
    </BrandSvg>
  );
}

export function TrustLocalBaqalaIcon({ className }: TrustProps) {
  return (
    <BrandSvg className={className}>
      <path d="M5 11.5V18h14v-6.5" fill="currentColor" />
      <path d="M4 11.5h16l-1.2-2.8H5.2L4 11.5Z" fill="currentColor" opacity={0.75} />
      <path d="M9.5 18v-3.5h5V18" fill="#fff" opacity={0.85} />
      <circle cx="18" cy="6.5" r="2.5" fill="currentColor" />
      <path d="M18 5v3M16.5 6.5h3" stroke="#fff" strokeWidth={1.2} opacity={0.85} />
    </BrandSvg>
  );
}

export function TrustPayOnDeliveryIcon({ className }: TrustProps) {
  return (
    <BrandSvg className={className}>
      <rect x="4" y="7" width="11" height="7" rx="1.2" fill="currentColor" />
      <circle cx="9.5" cy="10.5" r="1.5" fill="#fff" opacity={0.85} />
      <Accent d="M6 12.5h7v1H6v-1Z" />
      <rect x="14" y="9" width="6" height="8" rx="1" fill="currentColor" opacity={0.7} />
      <path d="M15.5 12h3M15.5 14h2" stroke="#fff" strokeWidth={1} strokeLinecap="round" opacity={0.9} />
    </BrandSvg>
  );
}

const TRUST_MAP = {
  fastDelivery: TrustFastDeliveryIcon,
  localBaqala: TrustLocalBaqalaIcon,
  payOnDelivery: TrustPayOnDeliveryIcon,
} as const;

export function TrustBrandIcon({
  name,
  className,
}: {
  name: TrustBrandIconName;
  className?: string;
}) {
  const Icon = TRUST_MAP[name];
  return <Icon className={className} />;
}
