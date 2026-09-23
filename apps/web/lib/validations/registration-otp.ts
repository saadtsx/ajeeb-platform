import { z } from "zod";
import {
  registerSchema,
  saudiPhoneLocalSchema,
  saudiPhoneSchema,
} from "./auth";

export const otpCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{4,8}$/, "Enter the verification code");

export const customerRegistrationSchema = registerSchema.extend({
  phone: saudiPhoneSchema,
  otp: otpCodeSchema,
});

const merchantAccountFields = registerSchema
  .omit({ fullName: true, phone: true, email: true })
  .extend({
    ownerName: z.string().min(2).max(120),
    shopName: z.string().min(2).max(120),
    email: z
      .string()
      .trim()
      .min(1, "Email is required")
      .email("Enter a valid email address"),
    commercialRegistrationNumber: z
      .string()
      .trim()
      .min(5, "Commercial registration number is too short")
      .max(30, "Commercial registration number is too long"),
  });

/** Step 1 — user enters 9 digits after +966. */
export const merchantAccountDetailsSchema = merchantAccountFields.extend({
  phone: saudiPhoneLocalSchema,
});

/** Step 2 — phone is already normalized to +966… from the draft. */
export const merchantAccountRegistrationSchema = merchantAccountFields.extend({
  phone: saudiPhoneSchema,
  otp: otpCodeSchema,
});

export type CustomerRegistrationInput = z.infer<
  typeof customerRegistrationSchema
>;
export type MerchantAccountRegistrationInput = z.infer<
  typeof merchantAccountRegistrationSchema
>;
