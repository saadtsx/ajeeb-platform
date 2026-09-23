export function DashboardListSkeleton({
  rows = 6,
  label = "Loading",
}: {
  rows?: number;
  label?: string;
}) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label={label}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-20 animate-pulse rounded-[20px] border border-line bg-surface"
          />
        ))}
      </div>
      <ul className="overflow-hidden rounded-[20px] border border-line">
        {Array.from({ length: rows }).map((_, i) => (
          <li
            key={i}
            className="border-b border-line bg-surface p-3 last:border-b-0"
          >
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 shrink-0 animate-pulse rounded-xl bg-surface-page" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-3.5 w-1/2 animate-pulse rounded bg-surface-page" />
                <div className="h-3 w-1/3 animate-pulse rounded bg-surface-page" />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
