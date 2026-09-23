"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { RegistrationPasswordFields } from "@/components/shared/registration-password-fields";
import { validateRegistrationPasswordPair } from "@/lib/validations/password-policy";
import { Button } from "@/components/ui/button";
import { VEHICLE_TYPES } from "@/lib/validations/register-driver";
import { registerDriverAction } from "@/server/actions/merchant-drivers";

const inputCls =
  "w-full rounded-xl border border-line bg-surface-page px-3 py-2 text-sm";
const labelCls = "mb-1 block text-xs font-bold text-ink";

const VEHICLE_LABELS: Record<
  (typeof VEHICLE_TYPES)[number],
  { en: string; ar: string }
> = {
  motorcycle: { en: "Motorcycle", ar: "دراجة نارية" },
  car: { en: "Car", ar: "سيارة" },
  bicycle: { en: "Bicycle", ar: "دراجة هوائية" },
  van: { en: "Van", ar: "فان" },
};

export function AddDriverForm({ locale }: { locale: string }) {
  const ar = locale === "ar";
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const form = e.currentTarget;
    const formData = new FormData(form);
    const passwordError = validateRegistrationPasswordPair(
      String(formData.get("password") ?? ""),
      String(formData.get("confirmPassword") ?? ""),
      ar
    );
    if (passwordError) {
      setError(passwordError);
      return;
    }
    startTransition(async () => {
      const result = await registerDriverAction(locale, formData);
      if (result.error) {
        setError(result.error);
        return;
      }
      setSuccess(
        result.success ??
          (ar ? "تم تسجيل السائق بنجاح." : "Driver registered successfully")
      );
      form.reset();
      setAcceptedTerms(false);
      setFormKey((key) => key + 1);
      router.refresh();
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-[20px] border border-line bg-surface p-4 md:p-6"
      encType="multipart/form-data"
    >
      <div>
        <h2 className="text-sm font-bold text-ink">
          {ar ? "بيانات السائق" : "Driver details"}
        </h2>
        <p className="mt-1 text-xs text-ink-muted">
          {ar
            ? "أنشئ حساب سائق وارفع الرخصة وإقامة السائق."
            : "Create a driver account and upload license plus Driver Aqama."}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className={labelCls}>
            {ar ? "الاسم الكامل" : "Full name"}
          </span>
          <input
            name="fullName"
            required
            minLength={2}
            maxLength={120}
            autoComplete="name"
            className={inputCls}
          />
        </label>

        <label className="block">
          <span className={labelCls}>
            {ar ? "الجوال (لتسجيل الدخول)" : "Mobile (for login)"}
          </span>
          <input
            name="phone"
            required
            inputMode="tel"
            placeholder={ar ? "05xxxxxxxx" : "05xxxxxxxx"}
            className={inputCls}
          />
        </label>

        <label className="block">
          <span className={labelCls}>
            {ar ? "نوع المركبة" : "Vehicle type"}
          </span>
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
        </label>

        <label className="block">
          <span className={labelCls}>
            {ar ? "البريد الإلكتروني (اختياري)" : "Email (optional)"}
          </span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            className={inputCls}
          />
        </label>

        <div className="sm:col-span-2">
          <RegistrationPasswordFields
            key={formKey}
            locale={locale}
            inputClassName={inputCls}
            labelClassName={labelCls}
          />
        </div>

        <label className="block">
          <span className={labelCls}>
            {ar ? "رخصة القيادة" : "Driver license"}
          </span>
          <input
            name="license"
            type="file"
            required
            accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
            className={`${inputCls} file:me-3 file:rounded-lg file:border-0 file:bg-brand-light file:px-3 file:py-1 file:text-xs file:font-bold file:text-brand`}
          />
        </label>

        <label className="block">
          <span className={labelCls}>
            {ar ? "إقامة السائق" : "Driver Aqama"}
          </span>
          <input
            name="idProof"
            type="file"
            required
            accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
            className={`${inputCls} file:me-3 file:rounded-lg file:border-0 file:bg-brand-light file:px-3 file:py-1 file:text-xs file:font-bold file:text-brand`}
          />
        </label>
        <p className="sm:col-span-2 text-xs text-ink-muted">
          {ar
            ? "ارفع JPEG أو PNG أو PDF. لا يوجد حد أقصى لحجم الملف."
            : "Upload JPEG, PNG, or PDF. No file size limit."}
        </p>
      </div>

      <div className="space-y-3 rounded-xl border border-line bg-surface-page p-3">
        <h3 className="text-xs font-bold text-ink">
          Terms and conditions · الشروط والأحكام
        </h3>
        <p className="text-xs leading-5 text-ink-muted">
          The driver must fulfill all government rules and regulations in the
          Kingdom of Saudi Arabia to work in this field, including licenses,
          permits, insurance, and any other legal requirements.
        </p>
        <p className="text-xs leading-5 text-ink-muted" dir="rtl">
          يجب على السائق استيفاء جميع الأنظمة واللوائح الحكومية المعمول بها في
          المملكة العربية السعودية لمزاولة العمل في هذا المجال، بما في ذلك
          التراخيص والتصاريح والتأمين وأي متطلبات نظامية أخرى.
        </p>
        <label className="flex items-start gap-2 text-sm text-ink">
          <input
            name="acceptTerms"
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 rounded border-line accent-brand"
          />
          <span className="space-y-1">
            <span className="block">
              I confirm the driver accepts these terms and conditions and meets
              the legal requirements to work in Saudi Arabia.
            </span>
            <span className="block text-ink-muted" dir="rtl">
              أؤكد أن السائق يوافق على الشروط والأحكام ويستوفي المتطلبات
              النظامية للعمل في المملكة العربية السعودية.
            </span>
          </span>
        </label>
      </div>

      {error && (
        <p className="text-sm font-semibold text-red-700">{error}</p>
      )}
      {success && (
        <p className="text-sm font-semibold text-green-800">{success}</p>
      )}

      <Button type="submit" disabled={isPending || !acceptedTerms}>
        {isPending
          ? ar
            ? "جاري التسجيل…"
            : "Registering…"
          : ar
            ? "تسجيل السائق"
            : "Register driver"}
      </Button>
    </form>
  );
}
