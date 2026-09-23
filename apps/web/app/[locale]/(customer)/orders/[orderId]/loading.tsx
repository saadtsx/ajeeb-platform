import { homeCard } from "@/lib/home-layout";

export default function OrderDetailLoading() {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4" aria-busy="true">
      <div className={`${homeCard} h-36 animate-pulse`} />
      <div className={`${homeCard} h-28 animate-pulse`} />
      <div className={`${homeCard} h-40 animate-pulse`} />
    </div>
  );
}
