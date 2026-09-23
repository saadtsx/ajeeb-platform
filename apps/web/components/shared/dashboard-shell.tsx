"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import {
  DashboardSidebar,
  type SidebarItem,
} from "./dashboard-sidebar";

function MenuIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden
    >
      <path d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}

function CloseIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden
    >
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function DashboardShell({
  locale,
  items,
  title,
  children,
}: {
  locale: string;
  items: SidebarItem[];
  title: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const ar = locale === "ar";

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [drawerOpen]);

  return (
    <div className="flex min-h-dvh flex-col bg-surface-page md:flex-row">
      {/* Mobile top bar */}
      <header className="ajeeb-fixed-layer sticky top-0 z-30 flex shrink-0 items-center gap-3 border-b border-line bg-surface/95 px-3 py-3 backdrop-blur sm:px-4 md:hidden">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-nav text-ink transition-colors hover:bg-lavender-soft touch-manipulation"
          aria-label={ar ? "فتح القائمة" : "Open menu"}
          aria-expanded={drawerOpen}
        >
          <MenuIcon className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-extrabold text-brand">{title}</p>
        </div>
        <Logo locale={locale} compact />
      </header>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            className="absolute inset-0 animate-fade-in-backdrop bg-black/40"
            aria-label={ar ? "إغلاق القائمة" : "Close menu"}
            onClick={() => setDrawerOpen(false)}
          />
          <aside
            className={cn(
              "ajeeb-fixed-layer absolute top-0 flex h-full w-[min(288px,88vw)] max-w-full flex-col bg-surface shadow-2xl",
              "start-0 animate-slide-in-start"
            )}
            style={{ "--slide-dir": ar ? -1 : 1 } as CSSProperties}
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <Logo locale={locale} />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-nav text-ink hover:bg-lavender-soft touch-manipulation"
                aria-label={ar ? "إغلاق" : "Close"}
              >
                <CloseIcon className="h-5 w-5" />
              </button>
            </div>
            <div className="ajeeb-scroll min-h-0 flex-1 overflow-y-auto">
              <DashboardSidebar
                locale={locale}
                items={items}
                title={title}
                variant="drawer"
                onNavigate={() => setDrawerOpen(false)}
              />
            </div>
          </aside>
        </div>
      )}

      {/* Desktop sidebar */}
      <div className="hidden shrink-0 md:block">
        <DashboardSidebar
          locale={locale}
          items={items}
          title={title}
          variant="desktop"
        />
      </div>

      <main className="min-w-0 flex-1 overflow-x-hidden p-3 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:p-4 md:p-6 md:pb-6">
        {children}
      </main>
    </div>
  );
}
