"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { SessionUser } from "@/lib/auth/get-session";
import { ROLE_HOME_PATH } from "@/lib/auth/roles";

export function FigmaNav({
  locale,
  session,
}: {
  locale: string;
  session: SessionUser | null;
}) {
  const pathname = usePathname();

  const links = [
    { href: `/${locale}`, label: locale === "ar" ? "الرئيسية" : "Home", match: (p: string) => p === `/${locale}` || p === `/${locale}/` },
    { href: `/${locale}/stores`, label: locale === "ar" ? "المنتجات" : "Products", match: (p: string) => p.startsWith(`/${locale}/stores`) },
    { href: `/${locale}/cart`, label: locale === "ar" ? "السلة" : "Cart", match: (p: string) => p.startsWith(`/${locale}/cart`) },
    { href: `/${locale}/orders`, label: locale === "ar" ? "طلباتي" : "My order", match: (p: string) => p.startsWith(`/${locale}/orders`) },
    { href: `/${locale}/select-location`, label: locale === "ar" ? "العنوان" : "Location", match: (p: string) => p.startsWith(`/${locale}/select-location`) },
    { href: `/${locale}#contact`, label: locale === "ar" ? "تواصل" : "Contact", match: () => false },
  ];

  const partnerHref = session
    ? `/${locale}${ROLE_HOME_PATH[session.role]}`
    : `/${locale}/auth/login`;

  return (
    <nav className="menu">
      <div className="links">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={link.match(pathname) ? "active" : undefined}
          >
            {link.label}
          </Link>
        ))}
      </div>
      <div className="auth">
        {session ? (
          <>
            <Link className="btn btn-ghost" href={`/${locale}/profile`}>
              {session.fullName ?? (locale === "ar" ? "حسابي" : "Account")}
            </Link>
            {session.role === "merchant" && (
              <Link className="btn btn-ghost" href={`/${locale}/merchant/orders`}>
                {locale === "ar" ? "التاجر" : "Merchant"}
              </Link>
            )}
            {session.role === "driver" && (
              <Link className="btn btn-ghost" href={`/${locale}/driver/orders`}>
                {locale === "ar" ? "السائق" : "Driver"}
              </Link>
            )}
          </>
        ) : (
          <>
            <Link className="btn btn-ghost" href={`/${locale}/auth/login`}>
              {locale === "ar" ? "دخول" : "Login"}
            </Link>
            <Link className="btn btn-solid" href={`/${locale}/auth/login`}>
              {locale === "ar" ? "تسجيل" : "Register"}
            </Link>
          </>
        )}
        <Link className="btn btn-ghost" href={partnerHref}>
          {locale === "ar" ? "التاجر" : "Vendor"}
        </Link>
      </div>
    </nav>
  );
}
