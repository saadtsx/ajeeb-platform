import Link from "next/link";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export function QuickActionCard({
  href,
  title,
  description,
  icon,
  className,
}: {
  href: string;
  title: string;
  description?: string;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "flex items-start gap-3 rounded-[20px] border border-line bg-surface p-4 shadow-card transition-shadow hover:shadow-md",
        className
      )}
    >
      {icon && (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-light text-brand">
          {icon}
        </div>
      )}
      <div className="min-w-0">
        <p className="font-semibold text-ink">{title}</p>
        {description && (
          <p className="mt-0.5 text-sm text-ink-muted">{description}</p>
        )}
      </div>
    </Link>
  );
}
