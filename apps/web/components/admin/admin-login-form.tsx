"use client";

import { useState } from "react";
import {
  authAlertErrorCls,
  authInputCls,
  authLabelCls,
  authPrimaryBtnCls,
} from "@/components/auth/auth-field-styles";
import { PasswordInput } from "@/components/shared/password-input";
import { signInAdminAction } from "@/server/actions/auth";

export function AdminLoginForm({
  locale,
  returnTo,
}: {
  locale: string;
  returnTo?: string;
}) {
  const ar = locale === "ar";
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const formData = new FormData(e.currentTarget);
    if (returnTo) formData.set("returnTo", returnTo);
    const result = await signInAdminAction(locale, formData);
    if (result?.error) {
      setError(result.error);
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" aria-busy={loading}>
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ajeeb-text">
          {ar ? "دخول المسؤول" : "Admin sign in"}
        </h1>
        <p className="mt-1.5 text-sm font-medium text-ajeeb-muted">
          {ar
            ? "سجّل الدخول لإدارة المنصة."
            : "Sign in to manage the Ajeeb console."}
        </p>
      </div>

      <label className="block">
        <span className={authLabelCls}>{ar ? "البريد الإلكتروني" : "Email"}</span>
        <input
          name="email"
          type="email"
          required
          autoComplete="username"
          placeholder="admin@ajeeb.test"
          className={authInputCls}
        />
      </label>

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

      {error && (
        <p className={authAlertErrorCls} role="alert">
          {error}
        </p>
      )}

      <button type="submit" disabled={loading} className={authPrimaryBtnCls}>
        {loading
          ? ar
            ? "جاري التحميل…"
            : "Signing in…"
          : ar
            ? "تسجيل الدخول"
            : "Sign in"}
      </button>
    </form>
  );
}
