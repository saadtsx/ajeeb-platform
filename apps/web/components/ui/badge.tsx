import { cn } from "@/lib/utils";
import type { HTMLAttributes } from "react";

type BadgeVariant = "default" | "success" | "warn" | "muted";

const styles: Record<BadgeVariant, string> = {
  default: "bg-brand-light text-brand",
  success: "bg-green-50 text-status-ok",
  warn: "bg-amber-50 text-status-warn",
  muted: "bg-surface-alt text-ink-muted",
};

export function Badge({
  className,
  variant = "default",
  ...props
}: HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-pill px-2.5 py-0.5 text-xs font-semibold",
        styles[variant],
        className
      )}
      {...props}
    />
  );
}
