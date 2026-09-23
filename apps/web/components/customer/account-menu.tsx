"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import type { SessionUser } from "@/lib/auth/get-session";
import { ROLE_HOME_PATH } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";
import { signOutFromClient } from "./profile-sign-out-button";

function ProfileAvatar({
  session,
  locale,
}: {
  session: SessionUser;
  locale: string;
}) {
  const ar = locale === "ar";
  const initial = (session.fullName ?? session.email ?? "A").charAt(0).toUpperCase();

  return (
    <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-ajeeb-lavender ring-1 ring-ajeeb/10">
      <span className="text-sm font-extrabold text-ajeeb" aria-hidden>
        {initial}
      </span>
      <span className="sr-only">{session.fullName ?? (ar ? "الحساب" : "Account")}</span>
    </span>
  );
}

export function AccountMenu({
  locale,
  session,
  isMobileHome,
}: {
  locale: string;
  session: SessionUser;
  isMobileHome: boolean;
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const pathname = usePathname();
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLElement | null>>([]);
  const pendingRef = useRef(false);
  const focusOnOpenRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [signOutPending, startSignOut] = useTransition();
  const [signOutError, setSignOutError] = useState<string | null>(null);

  pendingRef.current = signOutPending;

  const profileHref = `/${locale}/profile`;
  const onProfile =
    pathname === profileHref || pathname.startsWith(`${profileHref}/`);
  const pendingLabel = ar ? "جاري الخروج…" : "Signing out…";
  const errorLabel = ar
    ? "تعذر تسجيل الخروج. حاول مرة أخرى."
    : "Could not sign out. Try again.";

  const linkItems = [
    {
      href: profileHref,
      label: ar ? "حسابي" : "Account",
      current: onProfile,
    },
    {
      href: `/${locale}/addresses`,
      label: ar ? "عناويني" : "My addresses",
      current: false,
    },
    ...(session.role !== "customer"
      ? [
          {
            href: `/${locale}${ROLE_HOME_PATH[session.role]}`,
            label: ar ? "لوحة التحكم" : "Dashboard",
            current: false,
          },
        ]
      : []),
  ];

  useEffect(() => {
    if (!open) return;
    if (focusOnOpenRef.current) {
      focusOnOpenRef.current = false;
      requestAnimationFrame(() => {
        itemRefs.current.find((el): el is HTMLElement => Boolean(el))?.focus();
      });
    }

    function focusByOffset(offset: number) {
      const items = itemRefs.current.filter((el): el is HTMLElement => Boolean(el));
      if (items.length === 0) return;
      const current = items.indexOf(document.activeElement as HTMLElement);
      const next =
        current < 0
          ? offset > 0
            ? 0
            : items.length - 1
          : (current + offset + items.length) % items.length;
      items[next]?.focus();
    }

    function onKey(e: KeyboardEvent) {
      if (pendingRef.current) {
        if (e.key === "Escape" || e.key === "Tab") e.preventDefault();
        return;
      }

      if (e.key === "Escape" || e.key === "Tab") {
        e.preventDefault();
        setOpen(false);
        buttonRef.current?.focus();
        return;
      }

      if (e.key === "ArrowDown") {
        e.preventDefault();
        focusByOffset(1);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        focusByOffset(-1);
        return;
      }
      if (e.key === "Home") {
        e.preventDefault();
        itemRefs.current.find(Boolean)?.focus();
        return;
      }
      if (e.key === "End") {
        e.preventDefault();
        const items = itemRefs.current.filter((el): el is HTMLElement => Boolean(el));
        items[items.length - 1]?.focus();
      }
    }

    function onPointerDown(e: PointerEvent) {
      if (pendingRef.current) return;
      const el = rootRef.current;
      if (el && e.target instanceof Node && !el.contains(e.target)) {
        const focusInside = el.contains(document.activeElement);
        setOpen(false);
        if (focusInside) buttonRef.current?.focus();
      }
    }

    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  function handleSignOut() {
    if (signOutPending) return;
    setSignOutError(null);
    startSignOut(() => {
      void signOutFromClient(locale, router).catch(() => {
        setSignOutError(errorLabel);
      });
    });
  }

  const itemClass =
    "flex min-h-11 w-full items-center px-4 py-2.5 text-start text-sm font-semibold text-ajeeb-text touch-manipulation focus-visible:outline-none focus-visible:bg-ajeeb-lavender focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ajeeb/30 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-lavender";

  return (
    <div className="relative" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        onClick={(e) => {
          if (signOutPending) return;
          setSignOutError(null);
          const willOpen = !open;
          focusOnOpenRef.current = willOpen && e.detail === 0;
          setOpen(willOpen);
        }}
        className={cn(
          "flex h-11 w-11 items-center justify-center rounded-full transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ajeeb/35 md:h-auto md:w-auto md:flex-col md:gap-0.5 md:px-1.5 md:py-0",
          isMobileHome
            ? "bg-white/95 shadow-[0_4px_14px_rgba(45,17,84,0.12)] ring-1 ring-white/80 md:bg-transparent md:shadow-none md:ring-0 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-white"
            : "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-lavender/80"
        )}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls={menuId}
        aria-busy={signOutPending || undefined}
        aria-label={ar ? "قائمة الحساب" : "Account menu"}
      >
        <ProfileAvatar session={session} locale={locale} />
        <span className="hidden max-w-[64px] truncate text-[11px] font-semibold leading-none md:inline" aria-hidden>
          {session.fullName?.split(" ")[0] ?? (ar ? "حسابي" : "Account")}
        </span>
      </button>
      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-label={ar ? "قائمة الحساب" : "Account menu"}
          aria-busy={signOutPending || undefined}
          className="absolute end-0 top-full z-50 mt-2 w-48 overflow-hidden rounded-xl border border-ajeeb-border bg-white py-1 shadow-lg"
        >
          {linkItems.map((item, index) => (
            <Link
              key={item.href}
              role="menuitem"
              tabIndex={-1}
              href={item.href}
              aria-current={item.current ? "page" : undefined}
              aria-disabled={signOutPending || undefined}
              onClick={(e) => {
                if (signOutPending) {
                  e.preventDefault();
                  return;
                }
                setOpen(false);
              }}
              ref={(el) => {
                itemRefs.current[index] = el;
              }}
              className={itemClass}
            >
              {item.label}
            </Link>
          ))}
          <button
            type="button"
            role="menuitem"
            tabIndex={-1}
            disabled={signOutPending}
            aria-busy={signOutPending || undefined}
            ref={(el) => {
              itemRefs.current[linkItems.length] = el;
            }}
            onClick={handleSignOut}
            className="flex min-h-11 w-full items-center px-4 py-2.5 text-start text-sm font-semibold text-red-600 touch-manipulation focus-visible:outline-none focus-visible:bg-red-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-red-200 disabled:pointer-events-none disabled:opacity-60 [@media(hover:hover)_and_(pointer:fine)]:hover:bg-red-50"
          >
            {signOutPending ? pendingLabel : ar ? "تسجيل الخروج" : "Sign out"}
          </button>
          <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
            {signOutPending ? pendingLabel : signOutError ?? ""}
          </span>
          {signOutError ? (
            <p className="px-4 pb-2 text-xs font-medium text-red-600" role="alert">
              {signOutError}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
