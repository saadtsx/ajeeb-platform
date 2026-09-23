export default function AuthLoading() {
  return (
    <div className="mt-5" aria-busy="true" aria-label="Loading sign in">
      <div className="h-4 w-48 animate-pulse rounded-md bg-ajeeb-border/80 motion-reduce:animate-none" />
      <div className="mt-3 grid grid-cols-3 gap-2">
        <div className="h-[76px] animate-pulse rounded-2xl bg-ajeeb motion-reduce:animate-none" />
        <div className="h-[76px] animate-pulse rounded-2xl border border-ajeeb-border/70 bg-white motion-reduce:animate-none" />
        <div className="h-[76px] animate-pulse rounded-2xl border border-ajeeb-border/70 bg-white motion-reduce:animate-none" />
      </div>
      <div className="mt-4 rounded-3xl border border-ajeeb-border/70 bg-white p-5 sm:p-8">
        <div className="h-8 w-40 animate-pulse rounded-lg bg-ajeeb-lavender motion-reduce:animate-none" />
        <div className="mt-2 h-4 w-64 animate-pulse rounded-md bg-ajeeb-lavender/80 motion-reduce:animate-none" />
        <div className="mt-6 h-12 animate-pulse rounded-xl bg-ajeeb-lavender motion-reduce:animate-none" />
        <div className="mt-4 h-12 animate-pulse rounded-2xl bg-ajeeb/20 motion-reduce:animate-none" />
      </div>
    </div>
  );
}
