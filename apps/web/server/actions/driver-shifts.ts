"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSessionUser } from "@/lib/auth/get-session";
import { errorMessage } from "@/lib/errors/messages";

export type ShiftRangeInput = {
  startDate: string; // "YYYY-MM-DD"
  endDate: string; // "YYYY-MM-DD"
  startTime: string; // "HH:MM"
  endTime: string; // "HH:MM"
};

function tr(locale: string, en: string, ar: string) {
  return locale === "ar" ? ar : en;
}

/** True if the current user may manage this driver's schedule. */
async function canManageDriver(driverId: string): Promise<{
  ok: boolean;
  isDriverSelf: boolean;
  userId?: string;
}> {
  const session = await getSessionUser();
  if (!session) return { ok: false, isDriverSelf: false };

  const admin = createAdminClient();
  const { data: driver } = await admin
    .from("drivers")
    .select("id, user_id")
    .eq("id", driverId)
    .maybeSingle();

  if (!driver) return { ok: false, isDriverSelf: false, userId: session.id };
  const drv = driver as { id: string; user_id: string };

  if (session.role === "admin")
    return { ok: true, isDriverSelf: false, userId: session.id };
  if (session.role === "driver" && drv.user_id === session.id) {
    return { ok: true, isDriverSelf: true, userId: session.id };
  }
  if (session.role === "merchant") {
    const { data: merchant } = await admin
      .from("merchants")
      .select("id")
      .eq("owner_user_id", session.id)
      .maybeSingle();
    const merchantId = (merchant as { id: string } | null)?.id;
    if (merchantId) {
      const { data: owned } = await admin
        .from("drivers")
        .select("id")
        .eq("id", driverId)
        .eq("merchant_id", merchantId)
        .maybeSingle();
      if (owned) return { ok: true, isDriverSelf: false, userId: session.id };
    }
  }
  return { ok: false, isDriverSelf: false, userId: session.id };
}

function validTime(t: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
}

function validDate(d: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(d);
}

type ExistingShift = {
  id: string;
  day_of_week: number | null;
  shift_date: string | null;
  start_date: string | null;
  end_date: string | null;
};

/** Whether an existing shift covers any day within [newStart, newEnd]. */
function overlapsRange(
  shift: ExistingShift,
  newStart: string,
  newEnd: string
): boolean {
  if (shift.start_date || shift.end_date) {
    const es = shift.start_date ?? "0000-01-01";
    const ee = shift.end_date ?? "9999-12-31";
    return !(ee < newStart || es > newEnd);
  }
  if (shift.shift_date) {
    return shift.shift_date >= newStart && shift.shift_date <= newEnd;
  }
  // Legacy daily / weekly rows apply every day, so they always overlap.
  return true;
}

/** Create one date-range shift for each selected driver. */
export async function saveDriverShiftsAction(
  locale: string,
  driverIds: string[],
  input: ShiftRangeInput
): Promise<{ error?: string }> {
  if (!driverIds || driverIds.length === 0) {
    return { error: tr(locale, "Select at least one driver.", "اختر سائقاً واحداً على الأقل.") };
  }
  if (!validDate(input.startDate) || !validDate(input.endDate)) {
    return { error: tr(locale, "Choose valid start and end dates.", "اختر تواريخ بداية ونهاية صحيحة.") };
  }
  if (input.endDate < input.startDate) {
    return { error: tr(locale, "End date must be on or after start date.", "يجب أن يكون تاريخ النهاية بعد أو يساوي تاريخ البداية.") };
  }
  if (!validTime(input.startTime) || !validTime(input.endTime)) {
    return { error: tr(locale, "Enter valid start and end times.", "أدخل أوقات بداية ونهاية صحيحة.") };
  }
  if (input.startTime === input.endTime) {
    return { error: tr(locale, "Start and end time cannot be the same.", "لا يمكن أن يكون وقت البداية والنهاية متطابقين.") };
  }

  // Permission check for every selected driver.
  let userId: string | undefined;
  for (const driverId of driverIds) {
    const perm = await canManageDriver(driverId);
    if (!perm.ok) return { error: errorMessage("notAuthorized", locale) };
    userId = perm.userId;
  }

  const admin = createAdminClient();

  // Saving a shift replaces whatever already covers this date range for the
  // driver, so a period never shows duplicate/overlapping entries.
  for (const driverId of driverIds) {
    const { data: existing } = await admin
      .from("driver_shifts")
      .select("id, day_of_week, shift_date, start_date, end_date")
      .eq("driver_id", driverId);

    const overlappingIds = ((existing ?? []) as ExistingShift[])
      .filter((s) => overlapsRange(s, input.startDate, input.endDate))
      .map((s) => s.id);

    if (overlappingIds.length > 0) {
      await admin.from("driver_shifts").delete().in("id", overlappingIds);
    }
  }

  const rows = driverIds.map((driverId) => ({
    driver_id: driverId,
    start_date: input.startDate,
    end_date: input.endDate,
    start_time: input.startTime,
    end_time: input.endTime,
    created_by: userId ?? null,
  }));

  const { error } = await admin.from("driver_shifts").insert(rows as never);

  if (error) return { error: error.message };

  revalidatePath(`/${locale}/merchant/drivers`);
  revalidatePath(`/${locale}/driver`);
  return {};
}

export async function deleteDriverShiftAction(
  locale: string,
  driverId: string,
  shiftId: string
): Promise<{ error?: string }> {
  const perm = await canManageDriver(driverId);
  if (!perm.ok) return { error: errorMessage("notAuthorized", locale) };

  const { error } = await createAdminClient()
    .from("driver_shifts")
    .delete()
    .eq("id", shiftId)
    .eq("driver_id", driverId);

  if (error) return { error: error.message };

  revalidatePath(`/${locale}/merchant/drivers`);
  revalidatePath(`/${locale}/driver`);
  return {};
}

export async function clearDriverShiftsAction(
  locale: string,
  driverId: string
): Promise<{ error?: string }> {
  const perm = await canManageDriver(driverId);
  if (!perm.ok) return { error: errorMessage("notAuthorized", locale) };

  const { error } = await createAdminClient()
    .from("driver_shifts")
    .delete()
    .eq("driver_id", driverId);

  if (error) return { error: error.message };

  revalidatePath(`/${locale}/merchant/drivers`);
  revalidatePath(`/${locale}/driver`);
  return {};
}

/** Driver manual online/offline toggle with an optional reason (e.g. namaz). */
export async function setDriverAvailabilityAction(
  locale: string,
  online: boolean,
  reason?: string | null
): Promise<{ error?: string }> {
  const session = await getSessionUser();
  if (!session) return { error: errorMessage("notAuthenticated", locale) };
  if (session.role !== "driver" && session.role !== "admin") {
    return { error: errorMessage("notAuthorized", locale) };
  }

  const admin = createAdminClient();
  const { data: driver } = await admin
    .from("drivers")
    .select("id")
    .eq("user_id", session.id)
    .maybeSingle();

  const driverId = (driver as { id: string } | null)?.id;
  if (!driverId) return { error: errorMessage("notAuthorized", locale) };

  const cleanReason = online
    ? null
    : (reason ?? "").toString().trim().slice(0, 120) || null;

  const { error } = await admin
    .from("drivers")
    .update({
      is_available: online,
      unavailable_reason: cleanReason,
      manual_off_since: online ? null : new Date().toISOString(),
    } as never)
    .eq("id", driverId);

  if (error) return { error: error.message };

  revalidatePath(`/${locale}/driver`);
  revalidatePath(`/${locale}/merchant/drivers`);
  return {};
}
