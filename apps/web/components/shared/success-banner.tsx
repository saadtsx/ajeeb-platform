import { cn } from "@/lib/utils";

export function SuccessBanner({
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
        "rounded-panel border border-green-200 bg-green-50 px-4 py-3 text-sm text-status-ok",
        className
      )}
      role="status"
    >
      {message}
    </div>
  );
}
