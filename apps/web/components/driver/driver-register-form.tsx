"use client";

import { useState } from "react";
import Link from "next/link";
import {
  completeDriverRegistrationAction,
  sendRegistrationOtpAction,
} from "@/server/actions/registration-otp";
import { OtpVerificationStep } from "@/components/shared/otp-verification-step";
import { RegistrationEntityHeader } from "@/components/shared/registration-entity-header";
import { RegistrationPasswordFields } from "@/components/shared/registration-password-fields";
import { validateRegistrationPasswordPair } from "@/lib/validations/password-policy";
import {
  ID_PROOF_TYPES,
  VEHICLE_TYPES,
  driverSelfRegisterSchema,
} from "@/lib/validations/register-driver";

const inputCls =
  "w-full rounded-xl border border-ajeeb-border bg-white px-4 py-3 text-sm font-medium text-ajeeb-text outline-none transition-colors placeholder:text-ajeeb-muted focus:border-ajeeb";
const labelCls = "mb-1.5 mt-4 block text-xs font-bold text-ajeeb-text";

const VEHICLE_LABELS: Record<
  (typeof VEHICLE_TYPES)[number],
  { en: string; ar: string }
> = {
  motorcycle: { en: "Motorcycle", ar: "دراجة نارية" },
  car: { en: "Car", ar: "سيارة" },
  bicycle: { en: "Bicycle", ar: "دراجة هوائية" },
  van: { en: "Van", ar: "فان" },
};

const ID_PROOF_LABELS: Record<
  (typeof ID_PROOF_TYPES)[number],
  { en: string; ar: string }
> = {
  national_id: { en: "National ID", ar: "الهوية الوطنية" },
  iqama: { en: "Iqama (Residence ID)", ar: "الإقامة" },
  passport: { en: "Passport", ar: "جواز السفر" },
  driving_license: { en: "Driving license", ar: "رخصة القيادة" },
};

type DriverDraft = {
  fullName: string;
  phone: string;
  email: string;
  password: string;
  vehicleType: string;
  idProofType: string;
};

export function DriverRegisterForm({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const [step, setStep] = useState<"details" | "otp">("details");
  const [draft, setDraft] = useState<DriverDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  function resetFlow() {
    setStep("details");
    setDraft(null);
    setError(null);
    setSuccess(null);
  }

  async function handleResendOtp() {
    if (!draft?.phone) return;
    setResending(true);
    setError(null);
    const result = await sendRegistrationOtpAction(locale, draft.phone);
    if (result.error) {
      setError(result.error);
    } else {
      setSuccess(result.success ?? null);
    }
    setResending(false);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);
    const formData = new FormData(e.currentTarget);

    if (step === "details") {
      const nextDraft: DriverDraft = {
        fullName: String(formData.get("fullName") ?? ""),
        phone: String(formData.get("phone") ?? ""),
        email: String(formData.get("email") ?? ""),
        password: String(formData.get("password") ?? ""),
        vehicleType: String(formData.get("vehicleType") ?? ""),
        idProofType: String(formData.get("idProofType") ?? ""),
      };

      const passwordError = validateRegistrationPasswordPair(
        nextDraft.password,
        String(formData.get("confirmPassword") ?? ""),
        ar
      );
      if (passwordError) {
        setError(passwordError);
        setLoading(false);
        return;
      }

      const validation = driverSelfRegisterSchema
        .omit({ otp: true })
        .safeParse({
          ...nextDraft,
          email: nextDraft.email || undefined,
        });
      if (!validation.success) {
        setError(validation.error.errors[0]?.message ?? "Invalid input");
        setLoading(false);
        return;
      }

      const result = await sendRegistrationOtpAction(locale, nextDraft.phone);
      if (result.error) {
        setError(result.error);
        setLoading(false);
        return;
      }

      setDraft(nextDraft);
      setStep("otp");
      setSuccess(result.success ?? null);
      setLoading(false);
      return;
    }

    if (!draft) {
      setError(ar ? "يرجى إعادة تعبئة النموذج." : "Please fill in the form again.");
      setStep("details");
      setLoading(false);
      return;
    }

    const completeData = new FormData();
    completeData.set("fullName", draft.fullName);
    completeData.set("phone", draft.phone);
    if (draft.email) {
      completeData.set("email", draft.email);
    }
    completeData.set("password", draft.password);
    completeData.set("vehicleType", draft.vehicleType);
    completeData.set("idProofType", draft.idProofType);
    completeData.set("otp", String(formData.get("otp") ?? ""));

    const result = await completeDriverRegistrationAction(locale, completeData);
    if (result?.error) {
      setError(result.error);
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-1">
      <RegistrationEntityHeader entity="driver" locale={locale} />
      {step === "details" ? (
        <>
          <p className="mb-1 text-sm font-medium text-ajeeb-muted">
            {ar
              ? "سنرسل رمز تحقق إلى جوالك. البريد الإلكتروني اختياري — يمكنك تسجيل الدخول بالجوال."
              : "We will verify your mobile. Email is optional — you can sign in with your phone."}
          </p>

          <label className={labelCls}>{ar ? "الاسم الكامل" : "Full name"}</label>
          <input name="fullName" required className={inputCls} />

          <label className={labelCls}>{ar ? "رقم الجوال" : "Mobile number"}</label>
          <input
            name="phone"
            required
            inputMode="tel"
            placeholder="5XXXXXXXX"
            className={inputCls}
          />

          <label className={labelCls}>
            {ar ? "البريد الإلكتروني (اختياري)" : "Email (optional)"}
          </label>
          <input name="email" type="email" className={inputCls} />

          <label className={labelCls}>
            {ar ? "نوع المركبة" : "Vehicle type"}
          </label>
          <select name="vehicleType" required className={inputCls} defaultValue="">
            <option value="" disabled>
              {ar ? "اختر…" : "Select…"}
            </option>
            {VEHICLE_TYPES.map((type) => (
              <option key={type} value={type}>
                {ar ? VEHICLE_LABELS[type].ar : VEHICLE_LABELS[type].en}
              </option>
            ))}
          </select>

          <label className={labelCls}>
            {ar ? "نوع إثبات الهوية" : "ID proof type"}
          </label>
          <select name="idProofType" required className={inputCls} defaultValue="">
            <option value="" disabled>
              {ar ? "اختر…" : "Select…"}
            </option>
            {ID_PROOF_TYPES.map((type) => (
              <option key={type} value={type}>
                {ar ? ID_PROOF_LABELS[type].ar : ID_PROOF_LABELS[type].en}
              </option>
            ))}
          </select>

          <RegistrationPasswordFields
            key={`driver-pwd-${step}-${draft?.phone ?? ""}`}
            locale={locale}
            defaultPassword={draft?.password ?? ""}
            inputClassName={inputCls}
            labelClassName={labelCls}
          />

          {error && (
            <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="touch-manipulation mt-5 min-h-[48px] w-full rounded-xl bg-ajeeb py-3 text-sm font-bold text-white transition-colors hover:bg-ajeeb-deep disabled:opacity-60"
          >
            {loading
              ? ar
                ? "جاري الإرسال…"
                : "Sending…"
              : ar
                ? "إرسال رمز التحقق"
                : "Send verification code"}
          </button>
        </>
      ) : (
        <>
          {success && (
            <p className="mb-3 rounded-lg bg-green-50 px-3 py-2 text-xs font-semibold text-green-800">
              {success}
            </p>
          )}
          <OtpVerificationStep
            locale={locale}
            phone={draft?.phone ?? ""}
            loading={loading}
            resending={resending}
            error={error}
            onResend={handleResendOtp}
            onBack={resetFlow}
          />
        </>
      )}

      <p className="pt-4 text-center text-sm">
        <Link
          href={`/${locale}/auth/login`}
          className="font-bold text-ajeeb hover:underline"
        >
          {ar ? "لديك حساب؟ سجّل الدخول" : "Have an account? Sign in"}
        </Link>
      </p>
    </form>
  );
}
