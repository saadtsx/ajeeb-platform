export function CartSkeleton({ variant = "page" }: { variant?: "page" | "drawer" }) {
  return (
    <div
      className={`flex flex-col gap-4 ${variant === "drawer" ? "" : "max-w-3xl"}`}
      aria-hidden
    >
      <div className="skeleton-shimmer h-12 rounded-2xl" />
      <div className="overflow-hidden rounded-2xl border border-ajeeb-border/40 bg-white">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className={`flex items-center gap-3 px-4 py-3 ${i > 1 ? "border-t border-ajeeb-border/40" : ""}`}
          >
            <div className="min-w-0 flex-1 space-y-2">
              <div className="skeleton-shimmer h-4 w-3/4 rounded-md" />
              <div className="skeleton-shimmer h-3 w-1/3 rounded-md" />
            </div>
            <div className="skeleton-shimmer h-8 w-24 rounded-full" />
            <div className="skeleton-shimmer h-4 w-14 rounded-md" />
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-ajeeb-border/40 bg-white p-4">
        <div className="skeleton-shimmer mb-3 h-4 w-28 rounded-md" />
        <div className="space-y-2">
          <div className="skeleton-shimmer h-3 w-full rounded-md" />
          <div className="skeleton-shimmer h-3 w-4/5 rounded-md" />
        </div>
        <div className="skeleton-shimmer mt-4 h-11 w-full rounded-xl" />
      </div>
    </div>
  );
}

export function CheckoutSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_340px] md:items-start" aria-hidden>
      <div className="flex flex-col gap-4">
        <div className="skeleton-shimmer h-48 rounded-2xl" />
        <div className="skeleton-shimmer h-28 rounded-2xl" />
      </div>
      <div className="skeleton-shimmer h-56 rounded-2xl md:sticky md:top-24" />
    </div>
  );
}
