export default function MerchantLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <div className="h-7 w-56 animate-pulse rounded bg-surface" />
      <div className="h-4 w-80 max-w-full animate-pulse rounded bg-surface" />
      <div className="h-64 animate-pulse rounded-[20px] border border-line bg-surface" />
    </div>
  );
}
