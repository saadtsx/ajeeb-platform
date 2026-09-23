"use client";

import type { ReactNode } from "react";
import { Logo } from "@/components/shared/logo";
import { AuthBrandPanel } from "./auth-brand-panel";
import { AuthRoleProvider } from "./auth-role-context";

export function AuthShell({
  locale,
  children,
  initialRole = "customer",
}: {
  locale: string;
  children: ReactNode;
  initialRole?: "customer" | "merchant" | "driver";
}) {
  return (
    <AuthRoleProvider initialRole={initialRole}>
      <main className="grid min-h-dvh w-full bg-ajeeb-lavender/35 lg:h-dvh lg:grid-cols-[1fr_1.15fr] lg:overflow-hidden">
        <section className="flex items-start justify-center px-5 py-8 pb-safe sm:px-8 sm:py-10 lg:h-full lg:overflow-y-auto lg:pt-14 lg:pb-2">
          <div className="w-full max-w-md">
            <Logo locale={locale} size="auth" />
            {children}
          </div>
        </section>
        <AuthBrandPanel locale={locale} />
      </main>
    </AuthRoleProvider>
  );
}
