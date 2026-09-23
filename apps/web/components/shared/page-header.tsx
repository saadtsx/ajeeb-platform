import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  action,
  variant = "default",
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  variant?: "default" | "legacy";
}) {
  if (variant === "legacy") {
    return (
      <div className="mb-6 space-y-2 text-center">
        <h1 className="legacy-section-title">{title}</h1>
        {description && (
          <p className="text-sm text-ink-muted sm:text-base">{description}</p>
        )}
        {action && <div className="flex justify-center pt-2">{action}</div>}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"
      )}
    >
      <div className="min-w-0">
        <h1 className="text-xl font-extrabold text-brand sm:text-2xl md:text-3xl">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-sm text-ink-muted sm:text-base">
            {description}
          </p>
        )}
      </div>
      {action && (
        <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
          {action}
        </div>
      )}
    </div>
  );
}
