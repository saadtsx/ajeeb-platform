"use client";

import { useMemo, useState } from "react";
import { PasswordInput } from "@/components/shared/password-input";
import {
  evaluatePasswordPolicy,
  passwordPolicyRuleLabels,
  type PasswordPolicyCheckId,
} from "@/lib/validations/password-policy";

const RULE_ORDER: PasswordPolicyCheckId[] = [
  "minLength",
  "uppercase",
  "number",
  "special",
];

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 12 12"
      className="h-2.5 w-2.5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M2.5 6.5 5 9l4.5-5.5" />
    </svg>
  );
}

function PasswordRequirement({
  met,
  label,
}: {
  met: boolean;
  label: string;
}) {
  return (
    <li className="flex items-start gap-2">
      <span
        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
          met
            ? "border-green-600 bg-green-600 text-white"
            : "border-ajeeb-border bg-white text-transparent"
        }`}
        aria-hidden
      >
        <CheckIcon />
      </span>
      <span
        className={`text-xs leading-snug ${
          met ? "font-semibold text-green-800" : "font-medium text-ajeeb-muted"
        }`}
      >
        {label}
      </span>
    </li>
  );
}

export function RegistrationPasswordFields({
  locale,
  inputClassName,
  labelClassName = "mb-1.5 mt-4 block text-xs font-bold text-ajeeb-text",
  defaultPassword = "",
}: {
  locale: string;
  inputClassName: string;
  labelClassName?: string;
  defaultPassword?: string;
}) {
  const ar = locale === "ar";
  const [password, setPassword] = useState(defaultPassword);
  const [confirmPassword, setConfirmPassword] = useState("");

  const checks = useMemo(() => evaluatePasswordPolicy(password), [password]);
  const ruleLabels = passwordPolicyRuleLabels(ar);
  const showMismatch =
    confirmPassword.length > 0 && password !== confirmPassword;

  return (
    <div className="space-y-0">
      <label className="block">
        <span className={labelClassName}>
          {ar ? "كلمة المرور" : "Password"}
        </span>
        <PasswordInput
          name="password"
          required
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          inputClassName={inputClassName}
        />
      </label>

      <div className="mt-3 rounded-xl border border-ajeeb-border/80 bg-ajeeb-lavender/25 px-3 py-2.5">
        <p className="text-xs font-bold text-ajeeb-text">
          {ar ? "متطلبات كلمة المرور" : "Password requirements"}
        </p>
        <ul className="mt-2 space-y-1.5" aria-live="polite">
          {RULE_ORDER.map((id) => (
            <PasswordRequirement
              key={id}
              met={checks[id]}
              label={ruleLabels[id]}
            />
          ))}
        </ul>
      </div>

      <label className="block">
        <span className={labelClassName}>
          {ar ? "تأكيد كلمة المرور" : "Confirm password"}
        </span>
        <PasswordInput
          name="confirmPassword"
          required
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          inputClassName={inputClassName}
        />
        {showMismatch && (
          <p className="mt-1.5 text-xs font-semibold text-red-700" role="alert">
            {ar ? "كلمتا المرور غير متطابقتين." : "Passwords do not match."}
          </p>
        )}
      </label>
    </div>
  );
}
