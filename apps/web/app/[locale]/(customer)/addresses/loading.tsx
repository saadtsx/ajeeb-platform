import { homeCard, homeSectionTitle, homeShell } from "@/lib/home-layout";

export default function AddressesLoading() {
  return (
    <div
      className={`${homeShell} mx-auto flex w-full max-w-2xl flex-col gap-5`}
      aria-busy="true"
      aria-live="polite"
      role="status"
      aria-label="Loading addresses"
    >
      <span className="sr-only">Loading addresses</span>
      <div className={`${homeSectionTitle} h-7 w-40 max-w-[50%] rounded-lg skeleton-shimmer`} />
      <div className="h-4 w-64 max-w-[85%] rounded-md skeleton-shimmer" />
      <div className={`${homeCard} h-28 skeleton-shimmer`} />
      <div className={`${homeCard} h-28 skeleton-shimmer`} />
      <div className={`${homeCard} h-48 skeleton-shimmer`} />
    </div>
  );
}
