import { homeCard, homeSectionTitle } from "@/lib/home-layout";

export default function OrdersLoading() {
  return (
    <div className="mx-auto w-full max-w-3xl" aria-busy="true">
      <div className={`${homeSectionTitle} mb-4 h-7 w-36 animate-pulse rounded-lg bg-ajeeb-lavender`} />
      <div className={`${homeCard} mb-4 h-12 animate-pulse`} />
      <div className="flex flex-col gap-3">
        <div className={`${homeCard} h-36 animate-pulse`} />
        <div className={`${homeCard} h-36 animate-pulse`} />
      </div>
    </div>
  );
}
