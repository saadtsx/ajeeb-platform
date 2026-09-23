"use client";

import { useEffect } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { reportBoundaryError } from "@/lib/monitoring/report-boundary-error";

export default function MerchantError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const params = useParams();
  const locale = (params?.locale as string) ?? "en";
  const ar = locale === "ar";

  useEffect(() => {
    reportBoundaryError(error, "merchant");
  }, [error]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface-page p-4">
      <Card className="w-full max-w-md">
        <CardContent className="space-y-4 p-6 text-center">
          <h1 className="text-lg font-bold text-ink">
            {ar ? "تعذّر تحميل لوحة التاجر" : "Could not load merchant dashboard"}
          </h1>
          <p className="text-sm text-ink-muted">
            {ar
              ? "تم تسجيل الدخول. حدّث الصفحة أو حاول مرة أخرى."
              : "You are signed in. Refresh the page or try again."}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Button type="button" onClick={reset}>
              {ar ? "إعادة المحاولة" : "Try again"}
            </Button>
            <Link href={`/${locale}/merchant`}>
              <Button type="button" variant="secondary" className="w-full">
                {ar ? "لوحة التحكم" : "Dashboard"}
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
