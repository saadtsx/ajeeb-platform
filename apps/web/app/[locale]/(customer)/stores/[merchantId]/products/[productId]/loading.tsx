import { getLocale } from "next-intl/server";
import { homeCard } from "@/lib/home-layout";

export default async function ProductDetailLoading() {
  const locale = await getLocale();
  const ar = locale === "ar";
  const label = ar ? "جاري تحميل المنتج" : "Loading product";

  return (
    <div
      className="mx-auto flex w-full max-w-[1100px] flex-col gap-6 px-0 py-2 md:gap-8 md:px-2 md:py-4"
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label={label}
      data-ajeeb-loading="product-detail"
    >
      <span className="sr-only">{label}</span>

      <div className="skeleton-shimmer h-4 w-56 max-w-[70%] rounded-md" aria-hidden />

      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-8" aria-hidden>
        <div className="mx-auto aspect-square w-full max-w-[320px] rounded-[26px] sm:max-w-none">
          <div className="skeleton-shimmer h-full w-full rounded-[26px]" />
        </div>

        <section className={`${homeCard} space-y-5 p-5 sm:p-6`}>
          <div className="space-y-2">
            <div className="skeleton-shimmer h-3 w-24 rounded-md" />
            <div className="skeleton-shimmer h-7 w-3/4 rounded-md" />
            <div className="skeleton-shimmer h-4 w-1/3 rounded-md" />
          </div>
          <div className="skeleton-shimmer h-8 w-32 rounded-md" />
          <div className="skeleton-shimmer h-16 w-full rounded-2xl" />
          <div className="space-y-2">
            <div className="skeleton-shimmer h-4 w-full rounded-md" />
            <div className="skeleton-shimmer h-4 w-5/6 rounded-md" />
          </div>
          <div className="skeleton-shimmer h-24 w-full rounded-2xl" />
        </section>
      </div>
    </div>
  );
}
