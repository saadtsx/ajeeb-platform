import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/auth/get-session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { cn } from "@/lib/utils";
import { getMerchantForOwner } from "@/server/queries/merchants";
import {
  getMerchantDriverReport,
  type ReportPeriod,
} from "@/server/queries/driver-reports";

const PERIODS: ReportPeriod[] = ["daily", "weekly", "monthly"];

function periodLabel(period: ReportPeriod, isAr: boolean) {
  const map: Record<ReportPeriod, { en: string; ar: string }> = {
    daily: { en: "Today", ar: "اليوم" },
    weekly: { en: "This week", ar: "هذا الأسبوع" },
    monthly: { en: "This month", ar: "هذا الشهر" },
  };
  return isAr ? map[period].ar : map[period].en;
}

export default async function MerchantReportsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ period?: string }>;
}) {
  const { locale } = await params;
  const { period: periodParam } = await searchParams;
  const isAr = locale === "ar";
  const session = await getSessionUser();
  if (!session) return null;

  const merchant = await getMerchantForOwner(session.id);
  if (!merchant) notFound();
  const m = merchant as { id: string };

  const period: ReportPeriod = PERIODS.includes(periodParam as ReportPeriod)
    ? (periodParam as ReportPeriod)
    : "monthly";

  const report = await getMerchantDriverReport(m.id, period);

  return (
    <div className="space-y-4">
      <PageHeader
        title={isAr ? "تقرير التوصيل" : "Delivery report"}
        description={
          isAr
            ? "حالة توصيل كل سائق حسب الفترة (يومي / أسبوعي / شهري)."
            : "Each driver's delivery status filtered by period (daily / weekly / monthly)."
        }
      />

      {/* Period filter */}
      <div className="flex gap-2">
        {PERIODS.map((p) => {
          const active = p === period;
          return (
            <Link
              key={p}
              href={`/${locale}/merchant/reports?period=${p}`}
              className={cn(
                "rounded-panel border px-4 py-2 text-sm font-bold transition-colors",
                active
                  ? "border-brand bg-brand text-white"
                  : "border-line bg-surface text-ink hover:bg-lavender-soft"
              )}
            >
              {periodLabel(p, isAr)}
            </Link>
          );
        })}
      </div>

      {report.rows.length === 0 ? (
        <EmptyState
          title={isAr ? "لا يوجد سائقون" : "No drivers"}
          description={
            isAr
              ? "لا يوجد سائق مرتبط بمتجرك بعد."
              : "No drivers are linked to your store yet."
          }
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-start text-xs text-ink-muted">
                  <th className="p-3 text-start font-bold">
                    {isAr ? "السائق" : "Driver"}
                  </th>
                  <th className="p-3 text-center font-bold">
                    {isAr ? "تم التسليم" : "Delivered"}
                  </th>
                  <th className="p-3 text-center font-bold">
                    {isAr ? "مُسندة" : "Assigned"}
                  </th>
                  <th className="p-3 text-center font-bold">
                    {isAr ? "قيد التنفيذ الآن" : "In hand now"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.rows.map((r) => (
                  <tr key={r.id} className="border-b border-line last:border-0">
                    <td className="p-3 font-medium text-ink">{r.name}</td>
                    <td className="p-3 text-center font-bold text-ink">
                      {r.delivered}
                    </td>
                    <td className="p-3 text-center text-ink-muted">
                      {r.assigned}
                    </td>
                    <td className="p-3 text-center text-ink-muted">
                      {r.activeNow}
                    </td>
                  </tr>
                ))}
                <tr className="bg-surface-alt font-bold">
                  <td className="p-3 text-ink">{isAr ? "الإجمالي" : "Total"}</td>
                  <td className="p-3 text-center text-ink">
                    {report.totals.delivered}
                  </td>
                  <td className="p-3 text-center text-ink">
                    {report.totals.assigned}
                  </td>
                  <td className="p-3 text-center text-ink">
                    {report.totals.activeNow}
                  </td>
                </tr>
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      <p className="text-xs text-ink-muted">
        {isAr
          ? '"تم التسليم" و"مُسندة" ضمن الفترة المحددة. "قيد التنفيذ الآن" هي الطلبات التي لم تُسلّم بعد.'
          : '"Delivered" and "Assigned" are within the selected period. "In hand now" is orders not yet delivered.'}
      </p>
    </div>
  );
}
