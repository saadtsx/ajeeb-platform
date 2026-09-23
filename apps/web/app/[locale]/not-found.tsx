import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export default function LocaleNotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface-page p-4">
      <Card className="w-full max-w-md">
        <CardContent className="space-y-4 p-6 text-center">
          <p className="text-4xl font-extrabold text-brand">404</p>
          <h1 className="text-lg font-bold text-ink">
            الصفحة غير موجودة · Page not found
          </h1>
          <p className="text-sm text-ink-muted">
            الرابط غير صحيح أو لم يعد متاحاً. The link is invalid or no longer
            available.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
            <Link href="/ar">
              <Button type="button" variant="secondary" className="w-full">
                الرئيسية (AR)
              </Button>
            </Link>
            <Link href="/en">
              <Button type="button" className="w-full">
                Home (EN)
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
