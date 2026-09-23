"use client";

import Link from "next/link";
import { ArrowIcon } from "@/components/ajeeb/icons";
import { useAuthRole } from "./auth-role-context";

export function AuthExitLink({
  locale,
  checkout = false,
}: {
  locale: string;
  checkout?: boolean;
}) {
  const ar = locale === "ar";
  const { role } = useAuthRole();

  const href = checkout ? `/${locale}/cart` : `/${locale}`;
  const label = checkout
    ? ar
      ? "العودة إلى السلة"
      : "Return to basket"
    : role === "customer"
      ? ar
        ? "تصفح المتاجر دون تسجيل الدخول"
        : "Browse stores without signing in"
      : ar
        ? "العودة إلى عجيب"
        : "Back to Ajeeb";

  return (
    <p className="mt-5 text-center">
      <Link
        href={href}
        className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ajeeb-muted transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:text-ajeeb"
      >
        <ArrowIcon className="h-4 w-4 rotate-180 rtl:rotate-0" aria-hidden />
        {label}
      </Link>
    </p>
  );
}
