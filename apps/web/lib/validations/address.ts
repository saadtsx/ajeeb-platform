import { z } from "zod";

export const addressSchema = z.object({
  label: z.string().min(1).max(80),
  addressLine: z.string().min(3).max(500),
  city: z.string().max(120).optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  isDefault: z.boolean().optional(),
});
