"use client";

import { useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { reportBoundaryError } from "@/lib/monitoring/report-boundary-error";

export default function LocaleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const params = useParams();
  const locale = (params?.locale as string) ?? "ar";
  const ar = locale === "ar";

  useEffect(() => {
    reportBoundaryError(error, "locale");
  }, [error]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface-page p-4">
      <Card className="w-full max-w-md">
        <CardContent className="space-y-4 p-6 text-center">
          <p className="text-2xl" aria-hidden>
            ⚠️
          </p>
          <h1 className="text-lg font-bold text-ink">
            {ar ? "حدث خطأ غير متوقع" : "Something went wrong"}
          </h1>
          <p className="text-sm text-ink-muted">
            {ar
              ? "تعذّر تحميل هذه الصفحة. يمكنك المحاولة مرة أخرى أو العودة للرئيسية."
              : "This page could not be loaded. Try again or return home."}
          </p>
          {process.env.NODE_ENV === "development" && error.message && (
            <p className="rounded-panel bg-surface-alt px-3 py-2 text-start text-xs text-ink-muted">
              {error.message}
            </p>
          )}
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button type="button" onClick={reset}>
              {ar ? "إعادة المحاولة" : "Try again"}
            </Button>
            <Link href={`/${locale}`}>
              <Button type="button" variant="secondary" className="w-full">
                {ar ? "الرئيسية" : "Home"}
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
