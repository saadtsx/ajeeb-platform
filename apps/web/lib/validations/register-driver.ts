import { z } from "zod";
import { optionalEmailSchema, saudiPhoneSchema } from "@/lib/validations/auth";
import { registrationPasswordSchema } from "@/lib/validations/password-policy";
import { otpCodeSchema } from "@/lib/validations/registration-otp";

export const VEHICLE_TYPES = [
  "motorcycle",
  "car",
  "bicycle",
  "van",
] as const;

export type VehicleType = (typeof VEHICLE_TYPES)[number];

export const ID_PROOF_TYPES = [
  "national_id",
  "iqama",
  "passport",
  "driving_license",
] as const;

export type IdProofType = (typeof ID_PROOF_TYPES)[number];

export const registerDriverSchema = z.object({
  fullName: z.string().min(2).max(120),
  phone: saudiPhoneSchema,
  email: optionalEmailSchema,
  password: registrationPasswordSchema,
  vehicleType: z.enum(VEHICLE_TYPES),
});

export const driverSelfRegisterSchema = z.object({
  fullName: z.string().min(2).max(120),
  phone: saudiPhoneSchema,
  email: z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v.trim() : undefined))
    .pipe(z.string().email().optional()),
  password: registrationPasswordSchema,
  vehicleType: z.enum(VEHICLE_TYPES),
  idProofType: z.enum(ID_PROOF_TYPES),
  otp: otpCodeSchema,
});

export type RegisterDriverInput = z.infer<typeof registerDriverSchema>;
export type DriverSelfRegisterInput = z.infer<typeof driverSelfRegisterSchema>;
