import { homeCard, homeShell } from "@/lib/home-layout";

/**
 * Honest parent fallback while the async customer layout (session + addresses)
 * has not resolved a destination. Must not look like the Stores merchant grid.
 */
export function CustomerShellSkeleton({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const label = ar ? "جاري التحميل" : "Loading";

  return (
    <div
      className={`${homeShell} mx-auto flex w-full max-w-3xl flex-col gap-4`}
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label={label}
      data-ajeeb-loading="customer-shell"
    >
      <span className="sr-only">{label}</span>
      <div className="skeleton-shimmer h-8 w-40 max-w-[50%] rounded-lg" aria-hidden />
      <div className="skeleton-shimmer h-4 w-64 max-w-[80%] rounded-md" aria-hidden />
      <div className={`${homeCard} h-28 skeleton-shimmer`} aria-hidden />
      <div className={`${homeCard} h-28 skeleton-shimmer`} aria-hidden />
      <div className={`${homeCard} h-16 skeleton-shimmer`} aria-hidden />
    </div>
  );
}

/** Destination-shaped fallback for /stores. Matches StoresFeedSkeleton density. */
export function StoresRouteSkeleton({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const label = ar ? "جاري تحميل المتاجر" : "Loading stores";

  return (
    <div
      className={`${homeShell} flex w-full flex-col gap-6`}
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label={label}
      data-ajeeb-loading="stores"
    >
      <span className="sr-only">{label}</span>
      <div
        className="skeleton-shimmer h-12 w-full rounded-full md:hidden"
        aria-hidden
      />
      <div className="skeleton-shimmer h-8 w-48 max-w-[70%] rounded-lg" aria-hidden />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3 lg:grid-cols-4" aria-hidden>
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className={`${homeCard} h-36 skeleton-shimmer`} />
        ))}
      </div>
    </div>
  );
}

/** Shared shape for store detail + store category routes: breadcrumb, header, product grid. */
export function StoreDetailRouteSkeleton({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const label = ar ? "جاري تحميل المتجر" : "Loading store";

  return (
    <div
      className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-0 py-2 md:gap-8 md:px-2 md:py-4"
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label={label}
      data-ajeeb-loading="store-detail"
    >
      <span className="sr-only">{label}</span>

      <div className="skeleton-shimmer h-4 w-48 max-w-[60%] rounded-md" aria-hidden />

      <div className={`${homeCard} h-40 overflow-hidden sm:h-52`} aria-hidden>
        <div className="skeleton-shimmer h-full w-full" />
      </div>

      <div className="flex gap-2 overflow-hidden" aria-hidden>
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="skeleton-shimmer h-8 w-24 shrink-0 rounded-full" />
        ))}
      </div>

      <div className="flex gap-3 overflow-hidden" aria-hidden>
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="skeleton-shimmer h-[84px] w-[84px] shrink-0 rounded-full" />
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4" aria-hidden>
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className={`${homeCard} h-56 skeleton-shimmer`} />
        ))}
      </div>
    </div>
  );
}
