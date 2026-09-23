"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Logo } from "@/components/shared/logo";
import { completeSignOut } from "@/components/shared/sign-out-button";
import type { SessionUser } from "@/lib/auth/get-session";
import { SELECTED_ADDRESS_KEY } from "@/lib/cart/types";

export function FigmaHeader({
  locale,
  session,
}: {
  locale: string;
  session: SessionUser | null;
}) {
  const router = useRouter();
  const [deliveryOpen, setDeliveryOpen] = useState(false);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [signOutPending, startSignOut] = useTransition();
  const [deliveryLabel, setDeliveryLabel] = useState(
    locale === "ar" ? "اختر العنوان" : "Select Address"
  );

  useEffect(() => {
    try {
      const id = localStorage.getItem(SELECTED_ADDRESS_KEY);
      if (id) {
        setDeliveryLabel(
          locale === "ar" ? "عنوان محفوظ" : "Saved address"
        );
      }
    } catch {
      /* ignore */
    }
  }, [locale]);

  function handleSignOut() {
    setAvatarOpen(false);
    startSignOut(() => {
      void completeSignOut(locale, router);
    });
  }

  return (
    <header className="top">
      <div className="brand-block">
        <Logo className="logo" locale={locale} />
        <div className="delivery-block">
          <button
            type="button"
            className="delivery-trigger"
            onClick={() => setDeliveryOpen((o) => !o)}
            aria-expanded={deliveryOpen}
          >
            <span className="delivery-inline">
              <span className="delivery-prefix">
                {locale === "ar" ? "التوصيل إلى:" : "Delivery to:"}
              </span>
              <span className="delivery-value">{deliveryLabel}</span>
            </span>
            <span className="delivery-arrow">▼</span>
          </button>
        </div>
        {deliveryOpen && (
          <div className="delivery-menu open">
            <p>{locale === "ar" ? "اختر عنوان التوصيل" : "Select delivery address"}</p>
            <div className="delivery-actions">
              <Link
                className="delivery-btn primary"
                href={`/${locale}/select-location`}
                onClick={() => setDeliveryOpen(false)}
              >
                {locale === "ar" ? "اختر العنوان" : "Select address"}
              </Link>
            </div>
          </div>
        )}
      </div>

      <div className="search-shell">
        <label className="search-wrap" aria-label={locale === "ar" ? "بحث" : "Search"}>
          <span>⌕</span>
          <input
            type="search"
            placeholder={
              locale === "ar" ? "ابحث هنا" : "Search something here"
            }
            readOnly
          />
          <span>⚙</span>
        </label>
      </div>

      <div className="welcome-user">
        {session
          ? locale === "ar"
            ? `مرحباً ${session.fullName ?? ""}`
            : `Welcome ${session.fullName ?? ""}`
          : locale === "ar"
            ? "مرحباً"
            : "Welcome"}
      </div>

      <div className="actions">
        <Link className="bubble" href={`/${locale}/cart`} aria-label="Cart">
          🛒
        </Link>
        <Link className="bubble" href={`/${locale}/orders`} aria-label="Orders">
          📋
        </Link>
        <button
          type="button"
          className="avatar-btn"
          aria-label="Account"
          onClick={() => setAvatarOpen((o) => !o)}
        >
          <div
            className="avatar"
            style={{
              backgroundImage: "url(/figma/default-user-avatar.svg)",
            }}
          />
        </button>
        {avatarOpen && (
          <div className="avatar-menu open">
            {session ? (
              <>
                <Link href={`/${locale}/profile`} onClick={() => setAvatarOpen(false)}>
                  {locale === "ar" ? "إدارة الحساب" : "Account Management"}
                </Link>
                <button
                  type="button"
                  className="danger"
                  disabled={signOutPending}
                  onClick={handleSignOut}
                >
                  {signOutPending
                    ? locale === "ar"
                      ? "جاري الخروج…"
                      : "Signing out…"
                    : locale === "ar"
                      ? "تسجيل الخروج"
                      : "Sign Out"}
                </button>
              </>
            ) : (
              <Link href={`/${locale}/auth/login`} onClick={() => setAvatarOpen(false)}>
                {locale === "ar" ? "تسجيل الدخول" : "Sign in"}
              </Link>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
