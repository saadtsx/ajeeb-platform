type AuthenticaResult =
  | { ok: true; channel: "sms" | "whatsapp" }
  | { ok: false; error: string; status?: number };

const BASE_URL = "https://api.authentica.sa/api/v2";
const DEFAULT_WHATSAPP_TEMPLATE_ID = 1;
const FETCH_TIMEOUT_MS = 20_000;

/** Strip quotes; Next.js/dotenv may include literal quotes or mangle `$` in keys. */
function sanitizeEnvSecret(value: string | undefined): string | undefined {
  if (!value) return undefined;
  let trimmed = value.trim();
  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  trimmed = trimmed.replace(/\\\$/g, "$");
  return trimmed || undefined;
}

function getAuthenticaApiKey(): string | undefined {
  return sanitizeEnvSecret(
    process.env.AUTHENTICA_API_KEY || process.env.WHATSAPP_API_TOKEN
  );
}

export function isAuthenticaConfigured(): boolean {
  return Boolean(getAuthenticaApiKey());
}

/** Normalize to E.164 (+966...). */
export function normalizeE164Phone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (!digits) {
    throw new Error("Invalid phone number");
  }
  return `+${digits}`;
}

function authenticaHeaders(apiKey: string): HeadersInit {
  return {
    "X-Authorization": apiKey,
    Accept: "application/json",
    "Content-Type": "application/json",
  };
}

function getWhatsAppTemplateId(): number {
  const raw = process.env.AUTHENTICA_WHATSAPP_TEMPLATE_ID?.trim();
  if (!raw || raw === "0") {
    return DEFAULT_WHATSAPP_TEMPLATE_ID;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0
    ? parsed
    : DEFAULT_WHATSAPP_TEMPLATE_ID;
}

function getDefaultRegistrationOtpMethod(): "whatsapp" | "sms" {
  const raw = process.env.AUTHENTICA_REGISTRATION_OTP_METHOD?.trim().toLowerCase();
  return raw === "sms" ? "sms" : "whatsapp";
}

function generateOtpCode(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function formatFetchError(err: unknown): string {
  if (err instanceof Error) {
    const cause =
      err.cause instanceof Error
        ? err.cause.message
        : err.cause != null
          ? String(err.cause)
          : "";
    return cause ? `${err.message}: ${cause}` : err.message;
  }
  return String(err);
}

async function authenticaFetch(
  path: string,
  init: RequestInit
): Promise<{ response?: Response; error?: string }> {
  const url = `${BASE_URL}${path}`;

  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const response = await fetch(url, {
        ...init,
        signal: controller.signal,
      });
      clearTimeout(timeout);
      return { response };
    } catch (err) {
      clearTimeout(timeout);
      if (attempt === 0) continue;
      console.error(`[authentica] ${path} failed:`, formatFetchError(err));
      return { error: formatFetchError(err) };
    }
  }

  return { error: "Authentica request failed" };
}

export type SendRegistrationOtpOptions = {
  /** Defaults to AUTHENTICA_REGISTRATION_OTP_METHOD or whatsapp. */
  method?: "whatsapp" | "sms";
  /** 6-digit code; generated if omitted. */
  otp?: string;
  templateId?: number;
};

export type SendRegistrationOtpResult =
  | { ok: true; channel: "sms" | "whatsapp"; otp: string }
  | { ok: false; error: string; status?: number };

/** Send registration OTP via Authentica (customer / merchant / driver signup). */
export async function sendRegistrationOtp(
  phone: string,
  options: SendRegistrationOtpOptions = {}
): Promise<SendRegistrationOtpResult> {
  const apiKey = getAuthenticaApiKey();
  if (!apiKey) {
    return { ok: false, error: "AUTHENTICA_API_KEY is not configured" };
  }

  let normalizedPhone: string;
  try {
    normalizedPhone = normalizeE164Phone(phone);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Invalid phone number",
    };
  }

  const otp = (options.otp ?? generateOtpCode()).replace(/\D/g, "").slice(0, 6);
  const method = options.method ?? getDefaultRegistrationOtpMethod();
  const templateId = options.templateId ?? getWhatsAppTemplateId();
  const otpCode = otp.padStart(6, "0").slice(0, 6);

  const { response, error } = await authenticaFetch("/send-otp", {
    method: "POST",
    headers: authenticaHeaders(apiKey),
    body: JSON.stringify({
      method,
      phone: normalizedPhone,
      template_id: templateId,
      otp: otpCode,
    }),
  });

  if (error) {
    return { ok: false, error };
  }

  if (response!.ok) {
    return { ok: true, channel: method, otp: otpCode };
  }

  const errorBody = await response!.text().catch(() => "");
  return {
    ok: false,
    status: response!.status,
    error: errorBody || `Authentica send-otp returned ${response!.status}`,
  };
}

export type VerifyRegistrationOtpResult =
  | { ok: true }
  | { ok: false; error: string; status?: number };

/** Verify registration OTP entered by the user. */
export async function verifyRegistrationOtp(
  phone: string,
  otp: string
): Promise<VerifyRegistrationOtpResult> {
  const apiKey = getAuthenticaApiKey();
  if (!apiKey) {
    return { ok: false, error: "AUTHENTICA_API_KEY is not configured" };
  }

  let normalizedPhone: string;
  try {
    normalizedPhone = normalizeE164Phone(phone);
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Invalid phone number",
    };
  }

  const otpCode = otp.replace(/\D/g, "").padStart(6, "0").slice(0, 6);

  const { response, error } = await authenticaFetch("/verify-otp", {
    method: "POST",
    headers: authenticaHeaders(apiKey),
    body: JSON.stringify({
      phone: normalizedPhone,
      otp: otpCode,
    }),
  });

  if (error) {
    return { ok: false, error };
  }

  if (response!.ok) {
    return { ok: true };
  }

  const errorBody = await response!.text().catch(() => "");
  return {
    ok: false,
    status: response!.status,
    error: errorBody || `Authentica verify-otp returned ${response!.status}`,
  };
}
