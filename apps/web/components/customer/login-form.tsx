"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  authAlertErrorCls,
  authAlertSuccessCls,
  authInputCls,
  authLabelCls,
  authLinkCls,
  authPrimaryBtnCls,
} from "@/components/auth/auth-field-styles";
import { useAuthRole } from "@/components/auth/auth-role-context";
import { PasswordInput } from "@/components/shared/password-input";
import { authLoginHeadline, authLoginSubline } from "@/lib/auth/auth-ui-copy";
import { signInAction } from "@/server/actions/auth";
import {
  sendLoginOtpAction,
  verifyLoginOtpAction,
} from "@/server/actions/login-otp";

type AuthMethod = "otp" | "password";

const RESEND_SECONDS = 60;

function buildMobileIdentifier(mobileLocal: string) {
  const digits = mobileLocal.replace(/\D/g, "");
  if (digits.startsWith("966")) return digits;
  if (digits.startsWith("05")) return `966${digits.slice(1)}`;
  if (digits.startsWith("5")) return `966${digits}`;
  return digits ? `966${digits}` : "";
}

export function LoginForm({
  locale,
  returnTo,
  registered,
  passwordReset,
}: {
  locale: string;
  returnTo?: string;
  registered?: string;
  passwordReset?: boolean;
}) {
  const ar = locale === "ar";
  const router = useRouter();
  const { role } = useAuthRole();
  const [authMethod, setAuthMethod] = useState<AuthMethod>("otp");
  const [mobileLocal, setMobileLocal] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpPhone, setOtpPhone] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [resendIn, setResendIn] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendIn]);

  function resetOtpState() {
    setOtpSent(false);
    setOtpPhone("");
    setIdentifier("");
    setResendIn(0);
  }

  function switchAuthMethod(next: AuthMethod) {
    setAuthMethod(next);
    resetOtpState();
    setError(null);
    setSuccess(null);
  }

  async function sendOtp() {
    const id = buildMobileIdentifier(mobileLocal);
    if (!id) {
      setError(ar ? "أدخل رقم الجوال." : "Enter your mobile number.");
      return;
    }

    setLoading(true);
    setError(null);
    setSuccess(null);
    const result = await sendLoginOtpAction(locale, id);
    if (result.error) {
      setError(result.error);
      setLoading(false);
      return;
    }

    setIdentifier(id);
    setOtpPhone(result.phone ?? id);
    setOtpSent(true);
    setResendIn(RESEND_SECONDS);
    setSuccess(result.success ?? null);
    setLoading(false);
  }

  async function handleResendOtp() {
    if (resendIn > 0 || !identifier) return;
    setLoading(true);
    setError(null);
    const result = await sendLoginOtpAction(locale, identifier);
    if (result.error) {
      setError(result.error);
    } else {
      setSuccess(result.success ?? null);
      setResendIn(RESEND_SECONDS);
    }
    setLoading(false);
  }

  function completeSignIn(redirectTo?: string) {
    if (!redirectTo) return false;
    router.push(redirectTo);
    router.refresh();
    return true;
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    const formData = new FormData(e.currentTarget);
    const id = buildMobileIdentifier(mobileLocal);

    if (authMethod === "password") {
      if (!id) {
        setError(ar ? "أدخل رقم الجوال." : "Enter your mobile number.");
        setLoading(false);
        return;
      }
      formData.set("identifier", id);
      if (returnTo) formData.set("returnTo", returnTo);
      try {
        const result = await signInAction(locale, formData);
        if (result?.error) {
          setError(result.error);
          setLoading(false);
          return;
        }
        if (completeSignIn(result?.redirectTo)) return;
      } catch (err) {
        console.error("[auth] login form:", err);
        setError(
          ar
            ? "تعذر تسجيل الدخول. حاول مرة أخرى."
            : "Could not sign in. Please try again."
        );
      }
      setLoading(false);
      return;
    }

    if (!otpSent) {
      setLoading(false);
      await sendOtp();
      return;
    }

    const verifyData = new FormData();
    verifyData.set("identifier", identifier);
    verifyData.set("otp", String(formData.get("otp") ?? ""));
    if (returnTo) verifyData.set("returnTo", returnTo);

    try {
      const result = await verifyLoginOtpAction(locale, verifyData);
      if (result?.error) {
        setError(result.error);
        setLoading(false);
        return;
      }
      if (completeSignIn(result?.redirectTo)) return;
    } catch (err) {
      console.error("[auth] login otp verify:", err);
      setError(
        ar
          ? "تعذر تسجيل الدخول. حاول مرة أخرى."
          : "Could not sign in. Please try again."
      );
    }
    setLoading(false);
  }

  const showOtpField = authMethod === "otp" && otpSent;
  const headline = authLoginHeadline(role, ar, returnTo);
  const subline = authLoginSubline(role, ar, returnTo);

  return (
    <form onSubmit={handleSubmit} className="space-y-4" aria-busy={loading}>
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ajeeb-text">
          {headline}
        </h1>
        <p className="mt-1.5 text-sm font-medium leading-relaxed text-ajeeb-muted">
          {subline}
        </p>
      </div>

      {passwordReset && (
        <p className={authAlertSuccessCls}>
          {ar
            ? "تم تحديث كلمة المرور. يمكنك تسجيل الدخول الآن."
            : "Password updated. You can sign in now."}
        </p>
      )}

      {registered === "driver" && (
        <p className={authAlertSuccessCls}>
          {ar
            ? "تم تسجيل حساب السائق. سجّل الدخول الآن."
            : "Driver account created. Sign in now."}
        </p>
      )}

      <label className="block">
        <span className={authLabelCls}>
          {ar ? "رقم الجوال" : "Your mobile number"}
        </span>
        <div className="flex min-h-12 overflow-hidden rounded-xl border border-ajeeb-border bg-white focus-within:border-ajeeb">
          <span className="flex items-center border-e border-ajeeb-border bg-ajeeb-lavender/40 px-3 text-sm font-bold text-ajeeb-text">
            +966
          </span>
          <input
            name="mobileLocal"
            required
            inputMode="numeric"
            pattern="5[0-9]{8}"
            maxLength={9}
            placeholder="5XXXXXXXX"
            value={mobileLocal}
            onChange={(e) => {
              setMobileLocal(e.target.value);
              resetOtpState();
            }}
            className="min-w-0 flex-1 px-4 py-3 text-sm font-medium text-ajeeb-text outline-none placeholder:text-ajeeb-muted"
          />
        </div>
      </label>

      <fieldset>
        <legend className={authLabelCls}>
          {ar ? "طريقة التحقق" : "Authentication method"}
        </legend>
        <div className="flex gap-6">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-ajeeb-text">
            <input
              type="radio"
              name="authMethod"
              checked={authMethod === "otp"}
              onChange={() => switchAuthMethod("otp")}
              className="h-4 w-4 accent-ajeeb"
            />
            OTP
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-ajeeb-text">
            <input
              type="radio"
              name="authMethod"
              checked={authMethod === "password"}
              onChange={() => switchAuthMethod("password")}
              className="h-4 w-4 accent-ajeeb"
            />
            {ar ? "كلمة المرور" : "Password"}
          </label>
        </div>
      </fieldset>

      {authMethod === "otp" ? (
        showOtpField ? (
          <label className="block">
            <span className={authLabelCls}>{ar ? "رمز التحقق" : "Enter OTP"}</span>
            <div className="relative">
              <input
                name="otp"
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{4,8}"
                maxLength={8}
                placeholder="000000"
                className={`${authInputCls} pe-28 text-center tracking-[0.35em]`}
              />
              <button
                type="button"
                onClick={handleResendOtp}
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
            </div>
            {otpPhone && (
              <p className="mt-1 text-xs text-ajeeb-muted">
                {ar ? `أُرسل الرمز إلى ${otpPhone}` : `Code sent to ${otpPhone}`}
              </p>
            )}
          </label>
        ) : (
          <p className="text-xs text-ajeeb-muted">
            {ar
              ? "اضغط «إرسال الرمز وتسجيل الدخول» لإرسال رمز التحقق إلى جوالك."
              : "Tap Send code & sign in to send a verification code to your mobile."}
          </p>
        )
      ) : (
        <label className="block">
          <span className={authLabelCls}>{ar ? "كلمة المرور" : "Password"}</span>
          <PasswordInput
            name="password"
            required
            minLength={8}
            autoComplete="current-password"
            inputClassName={authInputCls}
          />
        </label>
      )}

      {success && <p className={authAlertSuccessCls}>{success}</p>}
      {error && (
        <p className={authAlertErrorCls} role="alert">
          {error}
        </p>
      )}

      <button type="submit" disabled={loading} className={authPrimaryBtnCls}>
        {loading
          ? ar
            ? "جاري التحميل…"
            : "Loading…"
          : authMethod === "otp" && !otpSent
            ? ar
              ? "إرسال الرمز وتسجيل الدخول"
              : "Send code & sign in"
            : ar
              ? "تسجيل الدخول"
              : "Sign in"}
      </button>

      {authMethod === "password" ? (
        <p className="text-center text-xs font-semibold text-ajeeb-muted">
          <Link href={`/${locale}/auth/forgot-password`} className={authLinkCls}>
            {ar ? "نسيت كلمة المرور؟" : "Forgot password?"}
          </Link>
        </p>
      ) : null}
    </form>
  );
}
