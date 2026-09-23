import { PinIcon } from "@/components/ajeeb/icons";
import { homeCard, homeSectionTitle, homeShell } from "@/lib/home-layout";

export default function SelectLocationLoading() {
  return (
    <div
      className={`${homeShell} mx-auto flex w-full max-w-2xl flex-col gap-5`}
      aria-busy="true"
      aria-live="polite"
      role="status"
      aria-label="Loading delivery location"
    >
      <span className="sr-only">Loading delivery location</span>
      <header>
        <div className={`${homeSectionTitle} h-7 w-56 max-w-[80%] rounded-lg skeleton-shimmer`} />
        <div className="mt-2 h-4 w-72 max-w-[95%] rounded-md skeleton-shimmer" />
      </header>
      <section className={`${homeCard} flex items-start gap-3 p-4`}>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ajeeb-lavender text-ajeeb">
          <PinIcon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1 space-y-2 pt-0.5">
          <div className="h-3 w-28 max-w-[50%] rounded-md skeleton-shimmer" />
          <div className="h-4 w-40 max-w-[70%] rounded-md skeleton-shimmer" />
        </div>
      </section>
      <div className={`${homeCard} h-24 skeleton-shimmer`} />
      <div className={`${homeCard} overflow-hidden`}>
        <div className="h-40 skeleton-shimmer" />
        <div className="space-y-2 p-4">
          <div className="h-4 w-36 max-w-[60%] rounded-md skeleton-shimmer" />
          <div className="h-10 w-full rounded-xl skeleton-shimmer" />
        </div>
      </div>
    </div>
  );
}
