import { homeCard, homeSectionTitle, homeShell } from "@/lib/home-layout";

export default function ProfileLoading() {
  return (
    <div
      className={`${homeShell} mx-auto flex w-full max-w-2xl flex-col`}
      aria-busy="true"
      aria-live="polite"
      role="status"
      aria-label="Loading account"
    >
      <span className="sr-only">Loading account</span>
      <div className={`${homeSectionTitle} h-7 w-28 max-w-[40%] rounded-lg skeleton-shimmer`} />
      <div className={`${homeCard} mt-4 flex items-center gap-3.5 p-4 sm:px-5 sm:py-5`}>
        <div className="h-14 w-14 shrink-0 rounded-full skeleton-shimmer" />
        <div className="min-w-0 flex-1 space-y-2">
          <div className="h-5 w-40 max-w-[70%] rounded-md skeleton-shimmer" />
          <div className="h-3.5 w-52 max-w-[85%] rounded-md skeleton-shimmer" />
          <div className="h-3 w-36 max-w-[60%] rounded-md skeleton-shimmer" />
        </div>
      </div>
      <div className={`${homeCard} mt-5 divide-y divide-ajeeb-border/40 overflow-hidden`}>
        <div className="h-14 skeleton-shimmer" />
        <div className="h-14 skeleton-shimmer" />
        <div className="h-14 skeleton-shimmer" />
      </div>
      <div className={`${homeCard} mt-3 h-14 skeleton-shimmer`} />
    </div>
  );
}
