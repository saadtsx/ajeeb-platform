import type { Metadata } from "next";
import { Logo } from "@/components/shared/logo";
import { homeCard } from "@/lib/home-layout";

export const metadata: Metadata = {
  title: "Admin sign in",
  robots: { index: false, follow: false },
};

export default async function AdminLoginLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const ar = locale === "ar";

  return (
    <main className="flex min-h-dvh items-center justify-center bg-ajeeb-lavender/35 px-5 py-10 pb-safe">
      <div className="w-full max-w-md">
        <Logo locale={locale} size="auth" />
        <p className="mt-1 text-xs font-bold uppercase tracking-wide text-ajeeb-muted">
          {ar ? "لوحة الإدارة" : "Admin console"}
        </p>
        <div className={`mt-6 ${homeCard} p-5 sm:p-8`}>{children}</div>
      </div>
    </main>
  );
}
