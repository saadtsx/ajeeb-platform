"use client";

import { useState } from "react";
import Link from "next/link";
import {
  completeMerchantRegistrationAction,
  sendMerchantRegistrationOtpAction,
  sendRegistrationOtpAction,
} from "@/server/actions/registration-otp";
import { OtpVerificationStep } from "@/components/shared/otp-verification-step";
import { RegistrationEntityHeader } from "@/components/shared/registration-entity-header";
import { RegistrationPasswordFields } from "@/components/shared/registration-password-fields";
import { validateRegistrationPasswordPair } from "@/lib/validations/password-policy";
import { MerchantShopTypeMultiSelect } from "@/components/merchant/merchant-shop-type-multi-select";
import type { ActiveShopType } from "@/server/queries/shop-types";
import { merchantAccountDetailsSchema } from "@/lib/validations/registration-otp";

const inputCls =
  "w-full rounded-xl border border-ajeeb-border bg-white px-4 py-3 text-sm font-medium text-ajeeb-text outline-none transition-colors placeholder:text-ajeeb-muted focus:border-ajeeb";
const labelCls = "mb-1.5 mt-4 block text-xs font-bold text-ajeeb-text";

type MerchantDraft = {
  ownerName: string;
  shopName: string;
  phone: string;
  email: string;
  password: string;
  commercialRegistrationNumber: string;
  shopTypeIds: string[];
};

export function MerchantRegisterForm({
  locale,
  shopTypes,
}: {
  locale: string;
  shopTypes: ActiveShopType[];
}) {
  const ar = locale === "ar";
  const [step, setStep] = useState<"details" | "otp">("details");
  const [draft, setDraft] = useState<MerchantDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [shopTypeIds, setShopTypeIds] = useState<string[]>([]);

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
      const password = String(formData.get("password") ?? "");
      const passwordError = validateRegistrationPasswordPair(
        password,
        String(formData.get("confirmPassword") ?? ""),
        ar
      );
      if (passwordError) {
        setError(passwordError);
        setLoading(false);
        return;
      }

      const validation = merchantAccountDetailsSchema.safeParse({
        ownerName: String(formData.get("ownerName") ?? ""),
        shopName: String(formData.get("shopName") ?? ""),
        phone: String(formData.get("phone") ?? ""),
        email: String(formData.get("email") ?? ""),
        password,
        commercialRegistrationNumber: String(
          formData.get("commercialRegistrationNumber") ?? ""
        ),
      });

      if (!validation.success) {
        setError(validation.error.errors[0]?.message ?? "Invalid input");
        setLoading(false);
        return;
      }

      if (shopTypes.length > 0 && shopTypeIds.length === 0) {
        setError(
          ar ? "اختر نوع متجر واحد على الأقل." : "Select at least one shop type."
        );
        setLoading(false);
        return;
      }

      const result = await sendMerchantRegistrationOtpAction(locale, formData);
      if (result.error) {
        setError(result.error);
        setLoading(false);
        return;
      }

      setDraft({
        ownerName: validation.data.ownerName,
        shopName: validation.data.shopName,
        phone: validation.data.phone,
        email: validation.data.email,
        password: validation.data.password,
        commercialRegistrationNumber: validation.data.commercialRegistrationNumber,
        shopTypeIds,
      });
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
    completeData.set("ownerName", draft.ownerName);
    completeData.set("shopName", draft.shopName);
    completeData.set("phone", draft.phone);
    completeData.set("email", draft.email);
    completeData.set("password", draft.password);
    completeData.set(
      "commercialRegistrationNumber",
      draft.commercialRegistrationNumber
    );
    draft.shopTypeIds.forEach((id) => completeData.append("shopTypeIds", id));
    completeData.set("otp", String(formData.get("otp") ?? ""));

    const result = await completeMerchantRegistrationAction(locale, completeData);
    if (result?.error) {
      setError(result.error);
      setLoading(false);
    } else if (result?.success) {
      setSuccess(result.success);
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-1">
      <RegistrationEntityHeader entity="merchant" locale={locale} />
      {step === "details" ? (
        <>
          <p className="mb-1 text-sm font-medium text-ajeeb-muted">
            {ar
              ? "الجوال والبريد الإلكتروني إلزاميان."
              : "Mobile number and email are required."}
          </p>

          <label className={labelCls}>{ar ? "اسم المالك" : "Owner name"}</label>
          <input name="ownerName" required className={inputCls} />

          <label className={labelCls}>{ar ? "اسم المتجر" : "Shop name"}</label>
          <input name="shopName" required className={inputCls} />

          <label className={labelCls}>{ar ? "رقم الجوال" : "Mobile number"}</label>
          <div className="flex overflow-hidden rounded-xl border border-ajeeb-border bg-white focus-within:border-ajeeb">
            <span className="flex items-center border-e border-ajeeb-border bg-ajeeb-lavender/40 px-3 text-sm font-bold text-ajeeb-text">
              +966
            </span>
            <input
              name="phone"
              required
              inputMode="numeric"
              pattern="5[0-9]{8}"
              maxLength={9}
              placeholder="5XXXXXXXX"
              className="min-w-0 flex-1 px-4 py-3 text-sm font-medium text-ajeeb-text outline-none placeholder:text-ajeeb-muted"
            />
          </div>

          <label className={labelCls}>
            {ar ? "البريد الإلكتروني" : "Email"}
          </label>
          <input name="email" type="email" required className={inputCls} />

          <label className={labelCls}>
            {ar ? "رقم السجل التجاري" : "Commercial registration number"}
          </label>
          <input
            name="commercialRegistrationNumber"
            required
            inputMode="numeric"
            placeholder={ar ? "مثال: 1010123456" : "e.g. 1010123456"}
            className={inputCls}
          />

          <RegistrationPasswordFields
            key={`merchant-pwd-${step}-${draft?.phone ?? ""}`}
            locale={locale}
            defaultPassword={draft?.password ?? ""}
            inputClassName={inputCls}
            labelClassName={labelCls}
          />

          {shopTypes.length > 0 && (
            <MerchantShopTypeMultiSelect
              locale={locale}
              shopTypes={shopTypes}
              selectedIds={shopTypeIds}
              onChange={setShopTypeIds}
            />
          )}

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
