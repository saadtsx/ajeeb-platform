export default function DownloadMasterListNewLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading products">
      <div className="space-y-2">
        <div className="h-7 w-64 animate-pulse rounded bg-surface-page" />
        <div className="h-4 w-96 max-w-full animate-pulse rounded bg-surface-page" />
      </div>

      <div className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-4 shadow-card md:flex-row">
        <div className="h-10 flex-1 animate-pulse rounded-xl bg-surface-page" />
        <div className="h-10 animate-pulse rounded-xl bg-surface-page md:w-72" />
      </div>

      <ul className="overflow-hidden rounded-[20px] border border-line">
        {Array.from({ length: 8 }).map((_, i) => (
          <li
            key={i}
            className="border-b border-line bg-surface p-3 last:border-b-0"
          >
            <div className="flex items-center gap-3">
              <div className="h-4 w-4 shrink-0 animate-pulse rounded bg-surface-page" />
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
