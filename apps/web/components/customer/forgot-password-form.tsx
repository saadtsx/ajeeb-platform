"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  authAlertErrorCls,
  authAlertSuccessCls,
  authInputCls,
  authLabelCls,
  authLinkCls,
  authPrimaryBtnCls,
} from "@/components/auth/auth-field-styles";
import { PasswordInput } from "@/components/shared/password-input";
import {
  resetPasswordAction,
  sendForgotPasswordOtpAction,
  verifyForgotPasswordOtpAction,
} from "@/server/actions/forgot-password";

const RESEND_SECONDS = 60;

type Step = "phone" | "otp" | "password";

export function ForgotPasswordForm({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const [step, setStep] = useState<Step>("phone");
  const [phoneLocal, setPhoneLocal] = useState("");
  const [otp, setOtp] = useState("");
  const [resendIn, setResendIn] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendIn]);

  async function sendOtp() {
    setLoading(true);
    setError(null);
    setSuccess(null);
    const result = await sendForgotPasswordOtpAction(locale, phoneLocal);
    if (result.error) {
      setError(result.error);
      setLoading(false);
      return;
    }
    setStep("otp");
    setOtp("");
    setResendIn(RESEND_SECONDS);
    setSuccess(result.success ?? null);
    setLoading(false);
  }

  async function verifyOtp() {
    setLoading(true);
    setError(null);
    setSuccess(null);
    const result = await verifyForgotPasswordOtpAction(locale, phoneLocal, otp);
    if (result.error) {
      setError(result.error);
      setLoading(false);
      return;
    }
    setStep("password");
    setSuccess(result.success ?? null);
    setLoading(false);
  }

  async function handleResend() {
    if (resendIn > 0) return;
    setLoading(true);
    setError(null);
    const result = await sendForgotPasswordOtpAction(locale, phoneLocal);
    if (result.error) {
      setError(result.error);
    } else {
      setSuccess(result.success ?? null);
      setResendIn(RESEND_SECONDS);
      setStep("otp");
      setOtp("");
    }
    setLoading(false);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    if (step === "phone") {
      await sendOtp();
      return;
    }

    if (step === "otp") {
      await verifyOtp();
      return;
    }

    const formData = new FormData(e.currentTarget);
    formData.set("phone", phoneLocal);
    const result = await resetPasswordAction(locale, formData);
    if (result?.error) {
      setError(result.error);
      setLoading(false);
    }
  }

  const subtitle =
    step === "phone"
      ? ar
        ? "أدخل رقم جوالك وسنرسل رمز تحقق."
        : "Enter your mobile number and we will send a verification code."
      : step === "otp"
        ? ar
          ? "أدخل رمز التحقق المرسل إلى جوالك."
          : "Enter the verification code sent to your mobile."
        : ar
          ? "اختر كلمة مرور جديدة لحسابك."
          : "Choose a new password for your account.";

  const submitLabel =
    step === "phone"
      ? ar
        ? "إرسال رمز التحقق"
        : "Send verification code"
      : step === "otp"
        ? ar
          ? "تحقق من الرمز"
          : "Verify code"
        : ar
          ? "تحديث كلمة المرور"
          : "Update password";

  return (
    <form onSubmit={handleSubmit} className="space-y-4" aria-busy={loading}>
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ajeeb-text">
          {ar ? "استعادة كلمة المرور" : "Reset password"}
        </h1>
        <p className="mt-1 text-sm font-medium text-ajeeb-muted">{subtitle}</p>
      </div>

      <label className="block">
        <span className={authLabelCls}>{ar ? "رقم الجوال" : "Mobile number"}</span>
        <div className="flex overflow-hidden rounded-xl border border-ajeeb-border bg-white focus-within:border-ajeeb">
          <span className="flex items-center border-e border-ajeeb-border bg-ajeeb-lavender/40 px-3 text-sm font-bold text-ajeeb-text">
            +966
          </span>
          <input
            name="phone"
            required
            readOnly={step !== "phone"}
            inputMode="numeric"
            pattern="5[0-9]{8}"
            maxLength={9}
            placeholder="5XXXXXXXX"
            value={phoneLocal}
            onChange={(e) => setPhoneLocal(e.target.value)}
            className={`min-w-0 flex-1 px-4 py-3 text-sm font-medium text-ajeeb-text outline-none placeholder:text-ajeeb-muted ${
              step !== "phone" ? "text-ajeeb-muted" : ""
            }`}
          />
        </div>
      </label>

      {(step === "otp" || step === "password") && (
        <label className="block">
          <span className={authLabelCls}>
            {ar ? "رمز التحقق" : "Verification code"}
          </span>
          <div className="relative">
            <input
              name="otp"
              required={step === "otp"}
              readOnly={step === "password"}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{4,8}"
              maxLength={8}
              placeholder="000000"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              className={`${authInputCls} pe-28 text-center tracking-[0.35em] ${
                step === "password" ? "text-ajeeb-muted" : ""
              }`}
            />
            {step === "otp" && (
              <button
                type="button"
                onClick={handleResend}
                disabled={resendIn > 0 || loading}
                className="absolute end-2 top-1/2 min-h-10 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-bold text-ajeeb transition-colors [@media(hover:hover)_and_(pointer:fine)]:hover:bg-ajeeb-lavender disabled:text-ajeeb-muted"
              >
                {resendIn > 0
                  ? ar
                    ? `إعادة (${resendIn}s)`
                    : `Resend (${resendIn}s)`
                  : ar
                    ? "إعادة الإرسال"
                    : "Resend"}
              </button>
            )}
          </div>
        </label>
      )}

      {step === "password" && (
        <>
          <label className="block">
            <span className={authLabelCls}>
              {ar ? "كلمة المرور الجديدة" : "New password"}
            </span>
            <PasswordInput
              name="password"
              required
              minLength={8}
              autoComplete="new-password"
              inputClassName={authInputCls}
            />
          </label>

          <label className="block">
            <span className={authLabelCls}>
              {ar ? "تأكيد كلمة المرور" : "Confirm password"}
            </span>
            <PasswordInput
              name="confirmPassword"
              required
              minLength={8}
              autoComplete="new-password"
              inputClassName={authInputCls}
            />
          </label>
        </>
      )}

      {success && (
        <p className={authAlertSuccessCls}>{success}</p>
      )}
      {error && (
        <p className={authAlertErrorCls} role="alert">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className={authPrimaryBtnCls}
      >
        {loading ? (ar ? "جاري التحميل…" : "Loading…") : submitLabel}
      </button>

      <p className="text-center text-sm">
        <Link
          href={`/${locale}/auth/login`}
          className={authLinkCls}
        >
          {ar ? "← العودة لتسجيل الدخول" : "← Back to sign in"}
        </Link>
      </p>
    </form>
  );
}
