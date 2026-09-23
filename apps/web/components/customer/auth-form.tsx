"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthCard } from "@/components/auth/auth-card";
import { AuthCheckoutBanner } from "@/components/auth/auth-context-banner";
import { AuthExitLink } from "@/components/auth/auth-exit-link";
import {
  authAlertErrorCls,
  authAlertSuccessCls,
  authInputCls,
  authLabelCls,
  authLinkCls,
  authPrimaryBtnCls,
} from "@/components/auth/auth-field-styles";
import { AuthJoinPath } from "@/components/auth/auth-join-path";
import { useAuthRole } from "@/components/auth/auth-role-context";
import { AuthRoleSegment } from "@/components/auth/auth-role-segment";
import {
  completeCustomerRegistrationAction,
  sendRegistrationOtpAction,
} from "@/server/actions/registration-otp";
import { LoginForm } from "@/components/customer/login-form";
import { OtpVerificationStep } from "@/components/shared/otp-verification-step";
import { RegistrationEntityHeader } from "@/components/shared/registration-entity-header";
import { RegistrationPasswordFields } from "@/components/shared/registration-password-fields";
import { registerSchema } from "@/lib/validations/auth";
import { validateRegistrationPasswordPair } from "@/lib/validations/password-policy";

const labelCls = `${authLabelCls} mt-4`;

type RegistrationDraft = {
  fullName: string;
  phone: string;
  email: string;
  password: string;
};

export function AuthForm({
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
  const checkoutReturn = Boolean(returnTo?.includes("/checkout"));
  const [mode, setMode] = useState<"login" | "register">("login");
  const [registerStep, setRegisterStep] = useState<"details" | "otp">("details");
  const [draft, setDraft] = useState<RegistrationDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (mode !== "register") return;
    if (role === "merchant") {
      router.push(`/${locale}/auth/register/merchant`);
    }
  }, [mode, role, locale, router]);

  function resetRegisterFlow() {
    setRegisterStep("details");
    setDraft(null);
    setError(null);
    setSuccess(null);
  }

  function switchMode(next: "login" | "register") {
    setMode(next);
    resetRegisterFlow();
    setError(null);
    setSuccess(null);
  }

  async function handleResendRegisterOtp() {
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

  async function handleRegisterSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(null);
    const formData = new FormData(e.currentTarget);

    if (registerStep === "details") {
      const nextDraft: RegistrationDraft = {
        fullName: String(formData.get("fullName") ?? ""),
        phone: String(formData.get("phone") ?? ""),
        email: String(formData.get("email") ?? ""),
        password: String(formData.get("password") ?? ""),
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

      const validation = registerSchema.safeParse({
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
      setRegisterStep("otp");
      setSuccess(result.success ?? null);
      setLoading(false);
      return;
    }

    if (!draft) {
      setError(ar ? "يرجى إعادة تعبئة النموذج." : "Please fill in the form again.");
      setRegisterStep("details");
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
    completeData.set("otp", String(formData.get("otp") ?? ""));
    if (returnTo) {
      completeData.set("returnTo", returnTo);
    }

    const result = await completeCustomerRegistrationAction(locale, completeData);
    if (result?.error) {
      setError(result.error);
      setLoading(false);
    } else if (result?.success) {
      setSuccess(result.success);
      setLoading(false);
      switchMode("login");
    }
  }

  return (
    <div>
      {checkoutReturn ? <AuthCheckoutBanner locale={locale} /> : null}
      <AuthRoleSegment locale={locale} checkout={checkoutReturn} />

      {mode === "login" ? (
        <>
          <AuthCard>
            <LoginForm
              locale={locale}
              returnTo={returnTo}
              registered={registered}
              passwordReset={passwordReset}
            />
            <AuthJoinPath
              locale={locale}
              onCreateShopper={() => switchMode("register")}
            />
          </AuthCard>
          <AuthExitLink locale={locale} checkout={checkoutReturn} />
        </>
      ) : (
        <>
          <AuthCard>
            <form onSubmit={handleRegisterSubmit} aria-busy={loading}>
              <RegistrationEntityHeader entity="customer" locale={locale} />
              {registerStep === "details" ? (
                <>
                  <label className={labelCls}>
                    {ar ? "الاسم الكامل" : "Full name"}
                  </label>
                  <input
                    name="fullName"
                    required
                    defaultValue={draft?.fullName}
                    className={authInputCls}
                  />

                  <label className={labelCls}>
                    {ar ? "رقم الجوال" : "Mobile number"}
                  </label>
                  <input
                    name="phone"
                    required
                    inputMode="tel"
                    defaultValue={draft?.phone}
                    placeholder="5XXXXXXXX"
                    className={authInputCls}
                  />

                  <label className={labelCls}>
                    {ar ? "البريد الإلكتروني (اختياري)" : "Email (optional)"}
                  </label>
                  <input
                    name="email"
                    type="email"
                    defaultValue={draft?.email}
                    className={authInputCls}
                  />

                  <RegistrationPasswordFields
                    key={`customer-pwd-${registerStep}-${draft?.phone ?? ""}`}
                    locale={locale}
                    defaultPassword={draft?.password ?? ""}
                    labelClassName={labelCls}
                    inputClassName={authInputCls}
                  />

                  {error && (
                    <p className={`mt-3 ${authAlertErrorCls}`} role="alert">
                      {error}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className={`mt-5 ${authPrimaryBtnCls}`}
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
                    <p className={`mb-3 ${authAlertSuccessCls}`}>{success}</p>
                  )}
                  <OtpVerificationStep
                    locale={locale}
                    phone={draft?.phone ?? ""}
                    loading={loading}
                    resending={resending}
                    error={error}
                    onResend={handleResendRegisterOtp}
                    onBack={resetRegisterFlow}
                  />
                </>
              )}
            </form>
            <p className="mt-5 border-t border-ajeeb-border/70 pt-4 text-center text-sm font-medium text-ajeeb-muted">
              {ar ? "لديك حساب؟" : "Have an account?"}{" "}
              <button
                type="button"
                onClick={() => switchMode("login")}
                className={`${authLinkCls} bg-transparent`}
              >
                {ar ? "سجّل الدخول" : "Sign in"}
              </button>
            </p>
          </AuthCard>
          <AuthExitLink locale={locale} checkout={checkoutReturn} />
        </>
      )}
    </div>
  );
}
