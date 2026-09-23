import { z } from "zod";
import { otpCodeSchema } from "@/lib/validations/registration-otp";
import { saudiPhoneLocalSchema, saudiPhoneSchema } from "./auth";

export const forgotPasswordPhoneSchema = z.object({
  phone: saudiPhoneLocalSchema,
});

export const verifyForgotPasswordOtpSchema = z.object({
  phone: saudiPhoneSchema,
  otp: otpCodeSchema,
});

export const updatePasswordSchema = z
  .object({
    phone: saudiPhoneSchema,
    password: z.string().min(8).max(72),
    confirmPassword: z.string().min(8).max(72),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });
