"use client";

const inputCls =
  "w-full rounded-xl border border-ajeeb-border bg-white px-4 py-3 text-center text-lg font-bold tracking-[0.35em] text-ajeeb-text outline-none transition-colors placeholder:text-ajeeb-muted focus:border-ajeeb";

export function OtpVerificationStep({
  locale,
  phone,
  loading,
  resending,
  error,
  onResend,
  onBack,
  purpose = "register",
}: {
  locale: string;
  phone: string;
  loading: boolean;
  resending: boolean;
  error: string | null;
  onResend: () => void;
  onBack: () => void;
  purpose?: "login" | "register";
}) {
  const ar = locale === "ar";
  const isLogin = purpose === "login";

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-lg font-extrabold text-ajeeb-text">
          {ar ? "أدخل رمز التحقق" : "Enter verification code"}
        </h2>
        <p className="mt-1 text-sm font-medium text-ajeeb-muted">
          {ar
            ? `أرسلنا رمزاً إلى ${phone} عبر واتساب أو SMS.`
            : `We sent a code to ${phone} via WhatsApp or SMS.`}
        </p>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-xs font-bold text-ajeeb-text">
          {ar ? "رمز التحقق" : "Verification code"}
        </span>
        <input
          name="otp"
          required
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\d{4,8}"
          maxLength={8}
          placeholder="000000"
          className={inputCls}
        />
      </label>

      {error && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="touch-manipulation min-h-[48px] w-full rounded-xl bg-ajeeb py-3 text-sm font-bold text-white transition-colors hover:bg-ajeeb-deep disabled:opacity-60"
      >
        {loading
          ? ar
            ? "جاري التحقق…"
            : "Verifying…"
          : isLogin
            ? ar
              ? "تأكيد وتسجيل الدخول"
              : "Verify & sign in"
            : ar
              ? "تأكيد والتسجيل"
              : "Verify & register"}
      </button>

      <div className="flex flex-col gap-2 sm:flex-row">
        <button
          type="button"
          onClick={onResend}
          disabled={resending || loading}
          className="touch-manipulation min-h-[44px] flex-1 rounded-xl border border-ajeeb-border py-2.5 text-sm font-bold text-ajeeb transition-colors hover:bg-ajeeb-lavender disabled:opacity-60"
        >
          {resending
            ? ar
              ? "جاري الإرسال…"
              : "Sending…"
            : ar
              ? "إعادة إرسال الرمز"
              : "Resend code"}
        </button>
        <button
          type="button"
          onClick={onBack}
          disabled={loading}
          className="touch-manipulation min-h-[44px] flex-1 rounded-xl py-2.5 text-sm font-bold text-ajeeb-muted transition-colors hover:bg-ajeeb-lavender"
        >
          {isLogin
            ? ar
              ? "تغيير البريد أو الجوال"
              : "Change email or mobile"
            : ar
              ? "تعديل البيانات"
              : "Edit details"}
        </button>
      </div>
    </div>
  );
}
