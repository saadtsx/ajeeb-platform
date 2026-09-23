import { z } from "zod";
import { registrationPasswordSchema } from "./password-policy";

export const saudiPhoneSchema = z
  .string()
  .transform((v) => v.replace(/\s/g, ""))
  .refine(
    (v) => /^(\+9665\d{8}|9665\d{8}|05\d{8}|5\d{8})$/.test(v),
    "Invalid Saudi mobile number"
  )
  .transform((v) => {
    if (v.startsWith("+966")) return v;
    if (v.startsWith("966")) return `+${v}`;
    if (v.startsWith("05")) return `+966${v.slice(1)}`;
    if (v.startsWith("5")) return `+966${v}`;
    return v;
  });

/** Local part only: 9 digits starting with 5 (user enters after +966). */
export const saudiPhoneLocalSchema = z
  .string()
  .transform((v) => v.replace(/\D/g, ""))
  .refine(
    (v) => /^5\d{8}$/.test(v),
    "Enter 9 digits starting with 5"
  )
  .transform((v) => `+966${v}`);

export const loginIdentifierSchema = z.object({
  identifier: z.string().min(1),
});

export const loginOtpSchema = z.object({
  identifier: z.string().min(1),
  otp: z
    .string()
    .trim()
    .regex(/^\d{4,8}$/, "Enter the verification code"),
});

export const loginPasswordSchema = z.object({
  identifier: z.string().min(1),
  password: z.string().min(8),
});

export const adminLoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8),
});

const optionalEmailSchema = z
  .string()
  .optional()
  .transform((v) => (v?.trim() ? v.trim() : undefined))
  .pipe(z.string().email().optional());

export { optionalEmailSchema };

export const registerSchema = z.object({
  email: optionalEmailSchema,
  password: registrationPasswordSchema,
  fullName: z.string().min(2).max(120),
  phone: saudiPhoneSchema,
});
