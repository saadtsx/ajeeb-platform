import { Suspense } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { DashboardListSkeleton } from "@/components/shared/dashboard-list-skeleton";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { getSessionUser } from "@/lib/auth/get-session";
import { getDriverByUserId } from "@/server/queries/drivers";
import { getDriverOrderBoard } from "@/server/queries/deliveries";
import { getDriverShifts } from "@/server/queries/driver-shifts";
import {
  saudiNow,
  mergedShiftIntervalsForDate,
  formatMinutes,
  computeDriverOnline,
} from "@/lib/time/saudi";
import { DriverStatusSwitch } from "@/components/driver/driver-status-switch";
import { DriverOrderBoardLive } from "@/components/realtime/driver-order-board-live";

export default async function DriverDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations("driver");

  return (
    <div className="space-y-5">
      <PageHeader title={t("dashboard")} />
      <Suspense fallback={<DashboardListSkeleton />}>
        <DriverDashboardBody locale={locale} />
      </Suspense>
    </div>
  );
}

async function DriverDashboardBody({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const session = await getSessionUser();
  if (!session) return null;

  const driver = await getDriverByUserId(session.id);

  const board = driver
    ? await getDriverOrderBoard(driver.id)
    : { toPickup: [], onTheWay: [], deliveredToday: [] };

  const now = saudiNow();
  const shifts = driver ? await getDriverShifts(driver.id) : [];
  const todayIntervals = driver ? mergedShiftIntervalsForDate(shifts, now) : [];
  const onlineStatus = driver
    ? computeDriverOnline(driver.is_available, shifts, now)
    : { online: false, reason: "off_shift" as const };

  return (
    <div className="space-y-5">
      <div className="-mt-2 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-muted">{session.fullName}</p>
        {driver ? (
          <DriverStatusSwitch
            locale={locale}
            online={onlineStatus.online}
            isAvailable={driver.is_available}
            unavailableReason={driver.unavailable_reason}
          />
        ) : null}
      </div>

      {!driver && (
        <Card className="border-status-warn bg-amber-50">
          <CardContent className="p-4 text-sm">
            {ar
              ? "لم يتم ربط حسابك كسائق. تواصل مع الإدارة."
              : "Your account is not linked as a driver. Contact admin."}
          </CardContent>
        </Card>
      )}

      {driver && (
        <>
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="text-xs font-bold text-ink-muted">
                  {ar ? "وردية اليوم" : "Today's shift"}
                </p>
                {todayIntervals.length > 0 ? (
                  <p className="mt-0.5 font-bold text-ink">
                    {todayIntervals
                      .map(
                        (iv) =>
                          `${formatMinutes(iv.start, ar)} – ${formatMinutes(iv.end, ar)}`
                      )
                      .join(" , ")}
                  </p>
                ) : (
                  <p className="mt-0.5 text-sm text-ink-muted">
                    {shifts.length === 0
                      ? ar
                        ? "لا توجد وردية — متاح طوال اليوم"
                        : "No shift — available all day"
                      : ar
                        ? "لا يعمل اليوم"
                        : "Off today"}
                  </p>
                )}
                <Link
                  href={`/${locale}/driver/shifts`}
                  className="mt-1 inline-block text-xs font-bold text-brand hover:underline"
                >
                  {ar ? "تعديل الورديات" : "Edit shifts"}
                </Link>
              </div>
            </CardContent>
          </Card>

          <DriverOrderBoardLive
            locale={locale}
            driverId={driver.id}
            initialBoard={board}
            driverOnline={onlineStatus.online}
          />
        </>
      )}
    </div>
  );
}
