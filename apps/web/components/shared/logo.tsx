import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export const AJEEB_LOGO_SRC = "/images/ajeeb/logo.jpg";

const SIZE_CLASS = {
  compact: "h-8 w-8",
  default: "h-10 w-10 sm:h-11 sm:w-11",
  auth: "h-12 w-12",
  footer: "h-10 w-10",
} as const;

export function Logo({
  locale,
  className,
  compact,
  size,
}: {
  locale: string;
  className?: string;
  /** @deprecated Use `size="compact"` instead. */
  compact?: boolean;
  size?: keyof typeof SIZE_CLASS;
}) {
  const resolvedSize = size ?? (compact ? "compact" : "default");
  const dimension = resolvedSize === "compact" ? 32 : resolvedSize === "auth" ? 48 : 44;

  return (
    <Link
      href={`/${locale}`}
      className={cn(
        "inline-flex shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ajeeb/35",
        className
      )}
      aria-label="Ajeeb"
    >
      <Image
        src={AJEEB_LOGO_SRC}
        alt="Ajeeb"
        width={dimension}
        height={dimension}
        className={cn("rounded-md object-cover", SIZE_CLASS[resolvedSize])}
        priority={resolvedSize === "auth" || resolvedSize === "default"}
      />
    </Link>
  );
}
