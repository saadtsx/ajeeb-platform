import { z } from "zod";

export type PasswordPolicyCheckId =
  | "minLength"
  | "uppercase"
  | "number"
  | "special";

export type PasswordPolicyChecks = Record<PasswordPolicyCheckId, boolean>;

export function evaluatePasswordPolicy(password: string): PasswordPolicyChecks {
  return {
    minLength: password.length >= 8,
    uppercase: /[A-Z]/.test(password),
    number: /\d/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };
}

export function isPasswordPolicyMet(password: string): boolean {
  const checks = evaluatePasswordPolicy(password);
  return Object.values(checks).every(Boolean);
}

export const registrationPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(72, "Password is too long")
  .refine((value) => /[A-Z]/.test(value), {
    message: "Password must include an uppercase letter",
  })
  .refine((value) => /\d/.test(value), {
    message: "Password must include a number",
  })
  .refine((value) => /[^A-Za-z0-9]/.test(value), {
    message: "Password must include a special character",
  });

export function passwordPolicyRuleLabels(ar: boolean): Record<
  PasswordPolicyCheckId,
  string
> {
  if (ar) {
    return {
      minLength: "8 أحرف على الأقل",
      uppercase: "حرف كبير واحد (A–Z)",
      number: "رقم واحد (0–9)",
      special: "رمز خاص واحد (!@#$…)",
    };
  }
  return {
    minLength: "At least 8 characters",
    uppercase: "One uppercase letter (A–Z)",
    number: "One number (0–9)",
    special: "One special character (!@#$…)",
  };
}

export function validateRegistrationPasswordPair(
  password: string,
  confirmPassword: string,
  ar: boolean
): string | null {
  if (!isPasswordPolicyMet(password)) {
    return ar
      ? "كلمة المرور لا تستوفي جميع المتطلبات."
      : "Password does not meet all requirements.";
  }
  if (password !== confirmPassword) {
    return ar ? "كلمتا المرور غير متطابقتين." : "Passwords do not match.";
  }
  return null;
}
