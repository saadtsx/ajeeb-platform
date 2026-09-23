import {
  clearPendingOtp,
  normalizeOtpCode,
  verifyPendingOtp,
} from "@/lib/auth/pending-otp";
import {
  verifyRegistrationOtp,
  type VerifyRegistrationOtpResult,
} from "@/lib/notifications/authentica-client";

/** Verify OTP: local pending cookie first, then Authentica API. */
export async function verifyOtpForPhone(
  phone: string,
  otp: string
): Promise<VerifyRegistrationOtpResult> {
  const code = normalizeOtpCode(otp);

  if (await verifyPendingOtp(phone, code)) {
    await clearPendingOtp();
    return { ok: true };
  }

  const remote = await verifyRegistrationOtp(phone, code);
  if (remote.ok) {
    await clearPendingOtp();
  }
  return remote;
}
