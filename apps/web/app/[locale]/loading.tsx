export default function LocaleLoading() {
  return (
    <div
      className="flex min-h-[50vh] items-center justify-center bg-surface-page px-4"
      aria-busy="true"
      aria-label="Loading"
    >
      <div
        className="h-10 w-10 animate-spin rounded-full border-4 border-lavender border-t-brand"
        aria-hidden
      />
    </div>
  );
}
