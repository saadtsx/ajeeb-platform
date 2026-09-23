import Link from "next/link";
import type { ComponentType } from "react";
import { ChevronIcon } from "@/components/ajeeb/icons";
import { cn } from "@/lib/utils";

type IconProps = { className?: string };

const rowClass =
  "flex min-h-14 w-full items-center gap-3 px-4 py-3 text-start touch-manipulation transition-colors duration-150 motion-reduce:transition-none focus-visible:z-10 focus-visible:outline-none focus-visible:bg-ajeeb-lavender/45 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ajeeb/30 active:bg-ajeeb-lavender/50 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-lavender/40";

export function ProfileActionRow({
  href,
  icon: Icon,
  title,
  value,
}: {
  href: string;
  icon: ComponentType<IconProps>;
  title: string;
  value?: string | null;
}) {
  const accessibleName = value ? `${title}. ${value}` : title;

  return (
    <Link href={href} prefetch className={rowClass} aria-label={accessibleName}>
      <ProfileActionInner Icon={Icon} title={title} value={value} />
    </Link>
  );
}

export function ProfileActionButton({
  icon: Icon,
  title,
  value,
  destructive,
  disabled,
  pendingLabel,
  onClick,
}: {
  icon: ComponentType<IconProps>;
  title: string;
  value?: string | null;
  destructive?: boolean;
  disabled?: boolean;
  pendingLabel?: string;
  onClick: () => void;
}) {
  const visibleTitle = disabled && pendingLabel ? pendingLabel : title;

  return (
    <button
      type="button"
      disabled={disabled}
      aria-busy={disabled || undefined}
      aria-label={visibleTitle}
      onClick={() => {
        if (disabled) return;
        onClick();
      }}
      className={cn(
        rowClass,
        "disabled:pointer-events-none disabled:opacity-60",
        destructive &&
          "active:bg-red-50/90 focus-visible:bg-red-50/80 focus-visible:ring-red-200 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-red-50"
      )}
    >
      <ProfileActionInner
        Icon={Icon}
        title={visibleTitle}
        value={value}
        destructive={destructive}
      />
    </button>
  );
}

function ProfileActionInner({
  Icon,
  title,
  value,
  destructive,
}: {
  Icon: ComponentType<IconProps>;
  title: string;
  value?: string | null;
  destructive?: boolean;
}) {
  return (
    <>
      <span className="flex h-5 w-5 shrink-0 items-center justify-center" aria-hidden>
        <Icon
          className={cn(
            "h-5 w-5",
            destructive ? "text-red-600" : "text-ajeeb-muted"
          )}
        />
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            "block text-[15px] font-semibold leading-5",
            destructive ? "text-red-600" : "text-ajeeb-text"
          )}
        >
          {title}
        </span>
        {value ? (
          <span className="mt-0.5 block truncate text-xs font-medium leading-4 text-ajeeb-muted">
            {value}
          </span>
        ) : null}
      </span>
      <span className="ms-auto flex h-4 w-4 shrink-0 items-center" aria-hidden>
        <ChevronIcon className="h-4 w-4 text-ajeeb-muted/70 rtl:rotate-180" />
      </span>
    </>
  );
}
