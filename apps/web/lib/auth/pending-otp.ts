import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

const PENDING_OTP_COOKIE = "ajeeb_pending_otp";
const PENDING_OTP_MAX_AGE_SECONDS = 60 * 10;

function otpSecret(): string {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.AUTHENTICA_API_KEY ??
    "ajeeb-otp-dev-fallback"
  );
}

export function normalizeOtpCode(otp: string): string {
  return otp.replace(/\D/g, "").padStart(6, "0").slice(0, 6);
}

function hashOtp(phone: string, otp: string): string {
  return createHmac("sha256", otpSecret())
    .update(`${phone}:${normalizeOtpCode(otp)}`)
    .digest("hex");
}

/** Store the OTP we sent so verify can succeed without a second Authentica call. */
export async function storePendingOtp(
  phone: string,
  otp: string
): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(
    PENDING_OTP_COOKIE,
    JSON.stringify({ phone, hash: hashOtp(phone, otp) }),
    {
      httpOnly: true,
      sameSite: "lax",
      maxAge: PENDING_OTP_MAX_AGE_SECONDS,
      path: "/",
    }
  );
}

export async function clearPendingOtp(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(PENDING_OTP_COOKIE);
}

export async function verifyPendingOtp(
  phone: string,
  otp: string
): Promise<boolean> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(PENDING_OTP_COOKIE)?.value;
  if (!raw) return false;

  try {
    const parsed = JSON.parse(raw) as { phone?: string; hash?: string };
    if (!parsed.phone || !parsed.hash || parsed.phone !== phone) {
      return false;
    }
    const expected = hashOtp(phone, otp);
    const stored = Buffer.from(parsed.hash, "hex");
    const candidate = Buffer.from(expected, "hex");
    if (stored.length !== candidate.length) return false;
    return timingSafeEqual(stored, candidate);
  } catch {
    return false;
  }
}
