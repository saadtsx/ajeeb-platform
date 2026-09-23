import type { ReactNode } from "react";

export type BrandIconProps = {
  className?: string;
  filled?: boolean;
};

export function BrandSvg({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      aria-hidden
    >
      {children}
    </svg>
  );
}

/** Accent layer — duotone second tone at 35% */
export function Accent({ d }: { d: string }) {
  return <path d={d} fill="currentColor" opacity={0.35} />;
}
