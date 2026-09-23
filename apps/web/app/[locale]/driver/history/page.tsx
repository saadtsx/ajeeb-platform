import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getSessionUser } from "@/lib/auth/get-session";
import { getDriverByUserId } from "@/server/queries/drivers";
import { getDriverHistory } from "@/server/queries/deliveries";
import { DriverOrderCard } from "@/components/driver/order-card";
import { cn } from "@/lib/utils";

type Period = "day" | "week" | "month";

function isValidDate(value?: string): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function startOfDay(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

function dateRangeWindow(fromStr?: string, toStr?: string): {
  since: string;
  until?: string;
} | null {
  if (!isValidDate(fromStr) && !isValidDate(toStr)) return null;

  let from = fromStr;
  let to = toStr;
  if (isValidDate(from) && isValidDate(to) && from > to) {
    [from, to] = [to, from];
  }

  const since = isValidDate(from)
    ? startOfDay(from).toISOString()
    : new Date(0).toISOString();

  const until = isValidDate(to)
    ? new Date(
        startOfDay(to).getFullYear(),
        startOfDay(to).getMonth(),
        startOfDay(to).getDate() + 1,
        0,
        0,
        0,
        0
      ).toISOString()
    : undefined;

  return { since, until };
}

function periodWindow(period: Period): { since: string; until?: string } {
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    0,
    0,
    0
  );
  if (period === "day") return { since: startOfToday.toISOString() };
  if (period === "week") {
    const d = new Date(startOfToday);
    d.setDate(d.getDate() - 6);
    return { since: d.toISOString() };
  }
  return {
    since: new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0).toISOString(),
  };
}

export default async function DriverHistoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ period?: string; fromDate?: string; toDate?: string }>;
}) {
  const { locale } = await params;
  const { period: periodParam, fromDate, toDate } = await searchParams;
  const ar = locale === "ar";
  const t = await getTranslations("driver");
  const session = await getSessionUser();
  if (!session) return null;

  const driver = await getDriverByUserId(session.id);
  if (!driver) {
    return (
      <div className="space-y-4">
        <PageHeader title={t("history")} />
        <Card>
          <CardContent className="p-6 text-sm text-ink-muted">
            {ar ? "لا يوجد حساب سائق." : "No driver profile found."}
          </CardContent>
        </Card>
      </div>
    );
  }

  const period: Period = (["day", "week", "month"] as Period[]).includes(
    periodParam as Period
  )
    ? (periodParam as Period)
    : "week";

  const usingDateRange =
    isValidDate(fromDate) || isValidDate(toDate);
  const range = usingDateRange ? dateRangeWindow(fromDate, toDate) : null;
  const { since, until } = range ?? periodWindow(period);
  const orders = await getDriverHistory(driver.id, since, until);

  const tabs: { key: Period; en: string; ar: string }[] = [
    { key: "day", en: "Today", ar: "اليوم" },
    { key: "week", en: "This week", ar: "هذا الأسبوع" },
    { key: "month", en: "This month", ar: "هذا الشهر" },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("history")}
        description={
          ar
            ? "طلباتك المُسلّمة. صفِّها حسب اليوم أو الأسبوع أو الشهر أو نطاق تاريخ."
            : "Your delivered orders. Filter by day, week, month, or a date range."
        }
      />

      {/* Period tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const active = !usingDateRange && tab.key === period;
          return (
            <Link
              key={tab.key}
              href={`/${locale}/driver/history?period=${tab.key}`}
              className={cn(
                "rounded-panel border px-4 py-2 text-sm font-bold transition-colors",
                active
                  ? "border-brand bg-brand text-white"
                  : "border-line bg-surface text-ink hover:bg-lavender-soft"
              )}
            >
              {ar ? tab.ar : tab.en}
            </Link>
          );
        })}
      </div>

      {/* Date range filter */}
      <form
        action={`/${locale}/driver/history`}
        method="get"
        className="flex flex-wrap items-end gap-3"
      >
        <label className="text-xs font-bold text-ink-muted">
          {ar ? "من تاريخ" : "From date"}
          <input
            type="date"
            name="fromDate"
            defaultValue={isValidDate(fromDate) ? fromDate : ""}
            className="mt-1 block rounded-panel border border-line bg-surface p-2 text-sm"
          />
        </label>
        <label className="text-xs font-bold text-ink-muted">
          {ar ? "إلى تاريخ" : "To date"}
          <input
            type="date"
            name="toDate"
            defaultValue={isValidDate(toDate) ? toDate : ""}
            className="mt-1 block rounded-panel border border-line bg-surface p-2 text-sm"
          />
        </label>
        <Button type="submit" size="sm" variant="secondary">
          {ar ? "تصفية" : "Filter"}
        </Button>
        {usingDateRange && (
          <Link
            href={`/${locale}/driver/history?period=week`}
            className="text-xs font-bold text-brand hover:underline"
          >
            {ar ? "مسح" : "Clear"}
          </Link>
        )}
      </form>

      <p className="text-xs text-ink-muted">
        {ar
          ? `عدد الطلبات المُسلّمة: ${orders.length}`
          : `${orders.length} delivered order${orders.length === 1 ? "" : "s"}`}
      </p>

      {orders.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center text-sm text-ink-muted">
            {ar
              ? "لا توجد طلبات مُسلّمة في هذه الفترة."
              : "No delivered orders in this period."}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {orders.map((item) => (
            <DriverOrderCard
              key={item.orderId}
              locale={locale}
              item={item}
              variant="delivered"
              showDeliveredAt
            />
          ))}
        </div>
      )}
    </div>
  );
}
