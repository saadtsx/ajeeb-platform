export default function CheckoutLoading() {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4" aria-busy aria-label="Loading checkout">
      <div className="skeleton-shimmer h-8 w-40 rounded-lg" />
      <div className="skeleton-shimmer h-28 rounded-2xl" />
      <div className="skeleton-shimmer h-48 rounded-2xl" />
      <div className="skeleton-shimmer h-14 rounded-xl" />
    </div>
  );
}
