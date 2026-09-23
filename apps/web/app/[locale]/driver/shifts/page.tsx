import { getTranslations } from "next-intl/server";
import { DashboardSection } from "@/components/dashboard/dashboard-section";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { getSessionUser } from "@/lib/auth/get-session";
import { getDriverByUserId } from "@/server/queries/drivers";
import { getDriverShifts } from "@/server/queries/driver-shifts";
import { computeDriverOnline } from "@/lib/time/saudi";
import { DriverAvailabilityToggle } from "@/components/driver/availability-toggle";
import { ShiftManager } from "@/components/shared/shift-manager";

export default async function DriverShiftsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const ar = locale === "ar";
  const t = await getTranslations("driver");
  const session = await getSessionUser();
  if (!session) return null;

  const driver = await getDriverByUserId(session.id);

  if (!driver) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("shifts")} description={session.fullName} />
        <Card className="border-status-warn bg-amber-50">
          <CardContent className="p-4 text-sm">
            {ar
              ? "لم يتم ربط حسابك كسائق. تواصل مع الإدارة."
              : "Your account is not linked as a driver. Contact admin."}
          </CardContent>
        </Card>
      </div>
    );
  }

  const shifts = await getDriverShifts(driver.id);
  const status = computeDriverOnline(driver.is_available, shifts);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("shifts")}
        description={
          ar
            ? "تحكّم في حالتك وحدّد ورديات عملك (بتوقيت السعودية)."
            : "Control your status and set your work shifts (Saudi time)."
        }
      />

      <DashboardSection title={ar ? "التوفر الآن" : "Availability now"}>
        <DriverAvailabilityToggle
          locale={locale}
          online={status.online}
          reason={status.reason}
          isAvailable={driver.is_available}
          unavailableReason={driver.unavailable_reason}
        />
      </DashboardSection>

      <DashboardSection title={ar ? "ورديات العمل" : "Work shifts"}>
        <Card>
          <CardContent className="p-4">
            <p className="mb-3 text-xs text-ink-muted">
              {ar
                ? "أضف أو مدّد وردياتك للعمل الإضافي (بتوقيت السعودية). ستكون غير متصل خارج هذه الأوقات."
                : "Add or extend your shifts for overtime (Saudi time). You'll be offline outside these hours."}
            </p>
            <ShiftManager
              locale={locale}
              drivers={[{ id: driver.id, name: driver.full_name }]}
              shiftsByDriver={{ [driver.id]: shifts }}
            />
          </CardContent>
        </Card>
      </DashboardSection>
    </div>
  );
}
