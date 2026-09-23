// Saudi Arabia uses AST (UTC+3) year-round with no daylight saving.
export const SAUDI_UTC_OFFSET_MINUTES = 3 * 60;

export type ShiftRow = {
  id: string;
  driver_id: string;
  day_of_week: number | null; // 0=Sunday .. 6=Saturday (legacy weekly)
  shift_date: string | null; // YYYY-MM-DD (legacy single date)
  start_date: string | null; // YYYY-MM-DD (date range start)
  end_date: string | null; // YYYY-MM-DD (date range end)
  start_time: string; // "HH:MM" or "HH:MM:SS" (Saudi local time)
  end_time: string;
};

export type SaudiNow = {
  dayOfWeek: number; // 0=Sunday .. 6=Saturday
  minutes: number; // minutes since midnight (Saudi local)
  dateStr: string; // YYYY-MM-DD (Saudi local date)
};

export const WEEKDAYS: { value: number; en: string; ar: string }[] = [
  { value: 0, en: "Sunday", ar: "الأحد" },
  { value: 1, en: "Monday", ar: "الإثنين" },
  { value: 2, en: "Tuesday", ar: "الثلاثاء" },
  { value: 3, en: "Wednesday", ar: "الأربعاء" },
  { value: 4, en: "Thursday", ar: "الخميس" },
  { value: 5, en: "Friday", ar: "الجمعة" },
  { value: 6, en: "Saturday", ar: "السبت" },
];

/** Current time expressed in Saudi local time. */
export function saudiNow(date: Date = new Date()): SaudiNow {
  const shifted = new Date(date.getTime() + SAUDI_UTC_OFFSET_MINUTES * 60 * 1000);
  const yyyy = shifted.getUTCFullYear();
  const mm = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(shifted.getUTCDate()).padStart(2, "0");
  return {
    dayOfWeek: shifted.getUTCDay(),
    minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
    dateStr: `${yyyy}-${mm}-${dd}`,
  };
}

export function timeToMinutes(t: string): number {
  const [h, m] = t.split(":");
  return Number(h) * 60 + Number(m || 0);
}

export function formatTime(t: string, isAr: boolean): string {
  const mins = timeToMinutes(t);
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h24 < 12 ? (isAr ? "ص" : "AM") : isAr ? "م" : "PM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

/** Whether `minutes` falls inside [start, end); handles overnight windows. */
function withinWindow(minutes: number, start: string, end: string): boolean {
  const s = timeToMinutes(start);
  const e = timeToMinutes(end);
  if (e <= s) return minutes >= s || minutes < e; // spans midnight
  return minutes >= s && minutes < e;
}

function shiftAppliesNow(shift: ShiftRow, ctx: SaudiNow): boolean {
  // Date-range shift (current model): applies when today is within the range.
  if (shift.start_date || shift.end_date) {
    if (shift.start_date && ctx.dateStr < shift.start_date) return false;
    if (shift.end_date && ctx.dateStr > shift.end_date) return false;
    return withinWindow(ctx.minutes, shift.start_time, shift.end_time);
  }
  if (shift.shift_date) {
    return (
      shift.shift_date === ctx.dateStr &&
      withinWindow(ctx.minutes, shift.start_time, shift.end_time)
    );
  }
  if (shift.day_of_week != null) {
    return (
      shift.day_of_week === ctx.dayOfWeek &&
      withinWindow(ctx.minutes, shift.start_time, shift.end_time)
    );
  }
  // Daily shift (no day / no date) applies every day.
  return withinWindow(ctx.minutes, shift.start_time, shift.end_time);
}

export function isWithinAnyShift(shifts: ShiftRow[], ctx: SaudiNow): boolean {
  return shifts.some((s) => shiftAppliesNow(s, ctx));
}

/** Whether a shift is scheduled for the given day (ignores the time of day). */
export function shiftAppliesOnDate(shift: ShiftRow, ctx: SaudiNow): boolean {
  if (shift.start_date || shift.end_date) {
    if (shift.start_date && ctx.dateStr < shift.start_date) return false;
    if (shift.end_date && ctx.dateStr > shift.end_date) return false;
    return true;
  }
  if (shift.shift_date) return shift.shift_date === ctx.dateStr;
  if (shift.day_of_week != null) return shift.day_of_week === ctx.dayOfWeek;
  return true; // daily
}

export type ShiftInterval = { start: number; end: number }; // minutes from midnight

/**
 * Today's working windows for a driver, with overlapping/adjacent shifts merged
 * into a single interval so the schedule shows one row per continuous window.
 * Overnight windows (end <= start) are treated as spanning into the next day.
 */
export function mergedShiftIntervalsForDate(
  shifts: ShiftRow[],
  ctx: SaudiNow
): ShiftInterval[] {
  const intervals = shifts
    .filter((s) => shiftAppliesOnDate(s, ctx))
    .map((s) => {
      const start = timeToMinutes(s.start_time);
      let end = timeToMinutes(s.end_time);
      if (end <= start) end += 24 * 60; // overnight
      return { start, end };
    })
    .sort((a, b) => a.start - b.start);

  const merged: ShiftInterval[] = [];
  for (const iv of intervals) {
    const last = merged[merged.length - 1];
    if (last && iv.start <= last.end) {
      last.end = Math.max(last.end, iv.end);
    } else {
      merged.push({ ...iv });
    }
  }
  return merged;
}

export function formatMinutes(mins: number, isAr: boolean): string {
  const m = ((mins % (24 * 60)) + 24 * 60) % (24 * 60);
  const h24 = Math.floor(m / 60);
  const mm = m % 60;
  const period = h24 < 12 ? (isAr ? "ص" : "AM") : isAr ? "م" : "PM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mm).padStart(2, "0")} ${period}`;
}

export type OnlineReason = "manual_off" | "no_schedule" | "in_shift" | "off_shift";

/**
 * Effective online status.
 * - Manual toggle off (namaz, break, etc.) wins for the rest of the Saudi day.
 * - Callers should pass is_available after refreshStaleManualOffline() so a
 *   forgotten manual-off from a prior day does not block shift-based status.
 * - No shifts defined => available (until a schedule is added).
 * - Otherwise online only inside an active shift window.
 */
export function computeDriverOnline(
  isAvailable: boolean,
  shifts: ShiftRow[],
  ctx: SaudiNow = saudiNow()
): { online: boolean; reason: OnlineReason } {
  if (!isAvailable) return { online: false, reason: "manual_off" };
  if (shifts.length === 0) return { online: true, reason: "no_schedule" };
  if (isWithinAnyShift(shifts, ctx)) return { online: true, reason: "in_shift" };
  return { online: false, reason: "off_shift" };
}

const MONTHS_EN = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export function formatDate(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  return `${d} ${MONTHS_EN[m - 1]} ${y}`;
}

export function describeShift(shift: ShiftRow, isAr: boolean): string {
  const time = `${formatTime(shift.start_time, isAr)} – ${formatTime(shift.end_time, isAr)}`;

  if (shift.start_date || shift.end_date) {
    const from = shift.start_date ? formatDate(shift.start_date) : "";
    const to = shift.end_date ? formatDate(shift.end_date) : "";
    const range =
      from && to
        ? from === to
          ? from
          : `${from} – ${to}`
        : from || to;
    return `${range} · ${time}`;
  }
  if (shift.shift_date) {
    return `${formatDate(shift.shift_date)} · ${time}`;
  }
  if (shift.day_of_week != null) {
    const day = WEEKDAYS.find((d) => d.value === shift.day_of_week);
    return `${isAr ? day?.ar : day?.en} · ${time}`;
  }
  return `${isAr ? "يومياً" : "Daily"} · ${time}`;
}
