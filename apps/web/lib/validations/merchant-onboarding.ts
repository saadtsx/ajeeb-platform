import { z } from "zod";
import {
  MERCHANT_OWNER_ID_TYPES,
  SHOP_REGISTRATION_TYPES,
} from "@/lib/merchants/document-types";
import { saudiPhoneSchema } from "./auth";

const radiusValues = [5, 10, 15, 20] as const;

export const merchantStoreSchema = z.object({
  businessName: z.string().min(2).max(120),
  businessNameAr: z.string().max(120).optional(),
  phone: saudiPhoneSchema,
  commercialRegistrationNumber: z
    .string()
    .max(30)
    .optional()
    .transform((v) => (v?.trim() ? v.trim() : undefined)),
  nationalAddressShortCode: z
    .string()
    .max(12)
    .optional()
    .transform((v) => (v?.trim() ? v.trim().replace(/\s/g, "").toUpperCase() : undefined)),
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
  shopTypeIds: z.array(z.string().uuid()).min(1, "Select at least one shop type"),
  categoryId: z.string().uuid("Select a store category"),
  ownerIdType: z.enum(MERCHANT_OWNER_ID_TYPES),
  shopRegistrationType: z.enum(SHOP_REGISTRATION_TYPES),
});

export type MerchantStoreInput = z.infer<typeof merchantStoreSchema>;
