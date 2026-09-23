"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ErrorBanner } from "@/components/shared/error-banner";
import { saveDriverShiftsAction } from "@/server/actions/driver-shifts";
import {
  describeShift,
  mergedShiftIntervalsForDate,
  formatMinutes,
  type SaudiNow,
  type ShiftRow,
} from "@/lib/time/saudi";

type DriverOption = { id: string; name: string };

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

export function ShiftManager({
  locale,
  drivers,
  shiftsByDriver,
  allowAll = false,
  todayOnly = false,
  now,
}: {
  locale: string;
  drivers: DriverOption[];
  shiftsByDriver: Record<string, ShiftRow[]>;
  allowAll?: boolean;
  todayOnly?: boolean;
  now?: SaudiNow;
}) {
  const isAr = locale === "ar";
  const router = useRouter();

  const showSelect = allowAll || drivers.length > 1;
  const [target, setTarget] = useState<string>(
    allowAll ? "all" : (drivers[0]?.id ?? "")
  );
  const [startDate, setStartDate] = useState(todayStr());
  const [endDate, setEndDate] = useState(todayStr());
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("17:00");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleApply() {
    setLoading(true);
    setError(null);
    const driverIds =
      target === "all" ? drivers.map((d) => d.id) : target ? [target] : [];
    const result = await saveDriverShiftsAction(locale, driverIds, {
      startDate,
      endDate,
      startTime,
      endTime,
    });
    setLoading(false);
    if (result?.error) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  const labelCls = "block text-xs font-bold text-ink-muted mb-1";
  const inputCls =
    "w-full rounded-panel border border-line p-2 text-sm bg-surface";

  return (
    <div className="space-y-4">
      {/* Add-shift form */}
      <div className="rounded-panel border border-line bg-surface-alt p-4">
        <p className="mb-3 text-sm font-bold text-ink">
          {isAr ? "تحديد وردية" : "Set a shift"}
        </p>

        <div className="space-y-3">
          {showSelect && (
            <div>
              <label className={labelCls}>{isAr ? "السائق" : "Driver"}</label>
              <select
                className={inputCls}
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              >
                {allowAll && (
                  <option value="all">
                    {isAr ? "جميع السائقين" : "All drivers"}
                  </option>
                )}
                {drivers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>
                {isAr ? "من تاريخ" : "Date from"}
              </label>
              <input
                type="date"
                className={inputCls}
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>
                {isAr ? "إلى تاريخ" : "Date to"}
              </label>
              <input
                type="date"
                className={inputCls}
                value={endDate}
                min={startDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>
                {isAr ? "من وقت" : "Time from"}
              </label>
              <input
                type="time"
                className={inputCls}
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div>
              <label className={labelCls}>{isAr ? "إلى وقت" : "Time to"}</label>
              <input
                type="time"
                className={inputCls}
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
          </div>

          <p className="text-xs text-ink-muted">
            {isAr
              ? "التوقيت بتوقيت السعودية. السائق غير متصل خارج أوقات الوردية."
              : "Times are in Saudi time. Drivers are offline outside their shift hours."}
          </p>

          <Button fullWidth disabled={loading} onClick={handleApply}>
            {loading
              ? isAr
                ? "جاري الحفظ…"
                : "Saving…"
              : isAr
                ? "حفظ الوردية"
                : "Save shift"}
          </Button>
        </div>
      </div>

      {error && <ErrorBanner message={error} />}

      {/* Schedule per driver (read-only) */}
      <div className="space-y-3">
        <p className="text-xs font-bold text-ink-muted">
          {todayOnly
            ? isAr
              ? "توقيت اليوم"
              : "Today's timing"
            : isAr
              ? "الجدول الحالي"
              : "Current schedule"}
        </p>
        {drivers.map((d) => {
          const shifts = shiftsByDriver[d.id] ?? [];

          if (todayOnly && now) {
            const intervals = mergedShiftIntervalsForDate(shifts, now);
            const emptyText =
              shifts.length === 0
                ? isAr
                  ? "لا توجد ورديات — متاح طوال اليوم."
                  : "No shifts — available all day."
                : isAr
                  ? "لا يعمل اليوم."
                  : "Off today.";
            return (
              <div key={d.id} className="rounded-panel border border-line p-3">
                <p className="mb-2 text-sm font-bold text-ink">{d.name}</p>
                {intervals.length === 0 ? (
                  <p className="text-xs text-ink-muted">{emptyText}</p>
                ) : (
                  <ul className="space-y-2">
                    {intervals.map((iv, i) => (
                      <li
                        key={i}
                        className="rounded-panel border border-line bg-surface px-3 py-2 text-sm font-medium text-ink"
                      >
                        {formatMinutes(iv.start, isAr)} – {formatMinutes(iv.end, isAr)}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          }

          return (
            <div key={d.id} className="rounded-panel border border-line p-3">
              <p className="mb-2 text-sm font-bold text-ink">{d.name}</p>
              {shifts.length === 0 ? (
                <p className="text-xs text-ink-muted">
                  {isAr
                    ? "لا توجد ورديات — متاح طوال اليوم حتى تُضاف وردية."
                    : "No shifts — available all day until a shift is set."}
                </p>
              ) : (
                <ul className="space-y-2">
                  {shifts.map((s) => (
                    <li
                      key={s.id}
                      className="rounded-panel border border-line bg-surface px-3 py-2 text-sm font-medium text-ink"
                    >
                      {describeShift(s, isAr)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
