import Link from "next/link";

export function MapsLink({
  lat,
  lng,
  label,
  className,
}: {
  lat?: number | null;
  lng?: number | null;
  label: string;
  className?: string;
}) {
  if (lat == null || lng == null) return null;

  const href = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

  return (
    <Link
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={
        className ??
        "inline-flex min-h-12 w-full items-center justify-center rounded-btn border border-brand bg-lavender-menu px-4 py-3 text-center font-bold text-brand"
      }
    >
      {label}
    </Link>
  );
}
