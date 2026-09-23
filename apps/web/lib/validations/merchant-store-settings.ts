import { z } from "zod";
import { optionalEmailSchema, saudiPhoneSchema } from "./auth";

const radiusValues = [5, 10, 15, 20] as const;

export const merchantStoreSettingsUpdateSchema = z.object({
  ownerName: z.string().min(2).max(120),
  businessName: z.string().min(2).max(120),
  businessNameAr: z.string().max(120).optional(),
  phone: saudiPhoneSchema,
  email: optionalEmailSchema,
  commercialRegistrationNumber: z
    .string()
    .max(30)
    .optional()
    .transform((v) => (v?.trim() ? v.trim() : undefined)),
  city: z.string().min(2).max(80),
  addressLine: z.string().max(200).optional(),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  serviceRadiusKm: z.coerce
    .number()
    .refine((v) => radiusValues.includes(v as (typeof radiusValues)[number])),
  deliveryFeeSar: z.coerce.number().min(0),
  minOrderSar: z.coerce.number().min(0),
  freeDeliveryThresholdSar: z.coerce.number().min(0),
  avgDeliveryMinutes: z.coerce.number().min(1).max(240),
  categoryIds: z.array(z.string().uuid()).min(1, "Select at least one category"),
});

export type MerchantStoreSettingsUpdateInput = z.infer<
  typeof merchantStoreSettingsUpdateSchema
>;
