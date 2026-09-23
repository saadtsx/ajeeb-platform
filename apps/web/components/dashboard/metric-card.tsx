import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export function MetricCard({
  label,
  value,
  hint,
  className,
  accent,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  className?: string;
  accent?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-[20px] border border-line bg-surface p-4 shadow-card",
        accent && "border-brand/20 bg-brand-light/30",
        className
      )}
    >
      <p className="text-xs font-medium text-ink-muted">{label}</p>
      <p className="mt-1 text-xl font-bold text-ink sm:text-2xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}
