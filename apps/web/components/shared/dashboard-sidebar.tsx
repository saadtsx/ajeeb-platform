"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import { RoutePrefetch } from "./route-prefetch";
import { SignOutButton } from "@/components/shared/sign-out-button";

export type SidebarItem = {
  href: string;
  label: string;
  badge?: number;
  badgeRevision?: number;
  hidden?: boolean;
};

export function DashboardSidebar({
  locale,
  items,
  title,
  userName,
  userEmail,
  variant = "desktop",
  onNavigate,
  signOutTo,
}: {
  locale: string;
  items: SidebarItem[];
  title: string;
  userName?: string;
  userEmail?: string;
  variant?: "desktop" | "drawer";
  onNavigate?: () => void;
  signOutTo?: "admin";
}) {
  const pathname = usePathname();
  const isAr = locale === "ar";
  const isDrawer = variant === "drawer";
  const displayName = userName || userEmail || (isAr ? "الحساب" : "Account");
  const prefetchHrefs = items.map((item) => `/${locale}${item.href}`);

  return (
    <aside
      className={cn(
        "flex w-full flex-col bg-surface",
        isDrawer
          ? "p-3"
          : "h-full min-h-dvh w-64 shrink-0 border-r border-line p-4"
      )}
    >
      {!isDrawer && (
        <div className="mb-6">
          <Logo locale={locale} />
          <p className="mt-1 text-xs font-semibold text-ink-muted">{title}</p>
        </div>
      )}
      {isDrawer && (
        <p className="mb-2 px-3 text-xs font-semibold text-ink-muted">{title}</p>
      )}
      {!isDrawer && <RoutePrefetch hrefs={prefetchHrefs} />}
      <nav className="flex flex-col gap-1">
        {items.map((item) => {
          if (item.hidden) return null;
          const href = `/${locale}${item.href}`;
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={item.href}
              href={href}
              prefetch
              onClick={onNavigate}
              className={cn(
                "flex min-h-[44px] items-center justify-between gap-2 rounded-nav px-3 py-2.5 text-sm font-bold transition-colors touch-manipulation",
                active
                  ? "bg-lavender-menu text-brand"
                  : "text-ink hover:bg-lavender-soft hover:text-brand"
              )}
            >
              <span className="min-w-0 break-words">{item.label}</span>
              {item.badge != null && item.badge > 0 && (
                <span
                  key={item.badgeRevision ?? item.badge}
                  className="animate-live-badge shrink-0 rounded-pill bg-brand px-2 py-0.5 text-[11px] font-extrabold text-white"
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {!isDrawer && (
        <div className="mt-auto pt-6">
          <div className="rounded-panel border border-line bg-surface-alt p-3">
            <div className="flex items-center gap-3">
              <span
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-white"
                aria-hidden="true"
              >
                {initials(displayName)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink">
                  {displayName}
                </p>
                {userEmail && userName && (
                  <p className="truncate text-xs text-ink-muted">{userEmail}</p>
                )}
              </div>
            </div>
            <SignOutButton
              locale={locale}
              signOutTo={signOutTo}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-btn border border-line bg-surface px-3 py-2 text-sm font-bold text-ink-muted transition-colors hover:bg-lavender-soft hover:text-brand"
            >
              <LogoutIcon />
              {isAr ? "تسجيل الخروج" : "Log out"}
            </SignOutButton>
          </div>
        </div>
      )}
    </aside>
  );
}

function LogoutIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
}
