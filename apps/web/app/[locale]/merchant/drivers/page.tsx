import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/auth/get-session";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { ShiftManager } from "@/components/shared/shift-manager";
import { getMerchantForOwner } from "@/server/queries/merchants";
import { getMerchantLinkedDrivers } from "@/server/queries/drivers";
import { getShiftsForDrivers } from "@/server/queries/driver-shifts";
import { saudiNow } from "@/lib/time/saudi";
import { formatOfflineReason } from "@/lib/drivers/status";

export default async function MerchantDriversPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const isAr = locale === "ar";
  const session = await getSessionUser();
  if (!session) return null;

  const merchant = await getMerchantForOwner(session.id);
  if (!merchant) notFound();
  const m = merchant as { id: string };

  const drivers = await getMerchantLinkedDrivers(m.id);
  const shiftsByDriver = await getShiftsForDrivers(drivers.map((d) => d.id));

  return (
    <div className="space-y-4">
      <PageHeader
        title={isAr ? "السائقون والورديات" : "Drivers & shifts"}
        description={
          isAr
            ? "اختر سائقاً (أو الجميع) وحدّد التاريخ والوقت (بتوقيت السعودية). سيكون السائق غير متصل خارج أوقات الوردية."
            : "Pick a driver (or everyone), then set the date and time (Saudi time). Drivers are offline outside their shift hours."
        }
      />

      {drivers.length === 0 ? (
        <EmptyState
          title={isAr ? "لا يوجد سائقون" : "No drivers"}
          description={
            isAr
              ? "لا يوجد سائق مرتبط بمتجرك بعد."
              : "No drivers are linked to your store yet."
          }
        />
      ) : (
        <>
          <Card>
            <CardContent className="p-4">
              <p className="mb-2 text-xs font-bold text-ink-muted">
                {isAr ? "الحالة الآن" : "Status now"}
              </p>
              <ul className="flex flex-wrap gap-2">
                {drivers.map((d) => {
                  const reason =
                    !d.is_available
                      ? formatOfflineReason(d.unavailable_reason, isAr)
                      : null;
                  return (
                    <li key={d.id}>
                      <Badge variant={d.is_online ? "success" : "muted"}>
                        {d.full_name} ·{" "}
                        {d.is_online
                          ? isAr
                            ? "متصل"
                            : "Online"
                          : reason
                            ? `${isAr ? "غير متصل" : "Offline"} — ${reason}`
                            : isAr
                              ? "غير متصل"
                              : "Offline"}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <ShiftManager
                locale={locale}
                allowAll
                todayOnly
                now={saudiNow()}
                drivers={drivers.map((d) => ({ id: d.id, name: d.full_name }))}
                shiftsByDriver={shiftsByDriver}
              />
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
