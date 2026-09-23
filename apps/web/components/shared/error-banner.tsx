import { cn } from "@/lib/utils";

export function ErrorBanner({
  message,
  className,
}: {
  message: string;
  className?: string;
}) {
  if (!message) return null;
  return (
    <div
      className={cn(
        "rounded-panel border border-red-200 bg-red-50 px-4 py-3 text-sm text-status-bad",
        className
      )}
      role="alert"
    >
      {message}
    </div>
  );
}
