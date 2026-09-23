import { z } from "zod";

export const createMerchantProductSchema = z.object({
  nameAr: z.string().min(1).max(120),
  nameEn: z.string().min(1).max(120),
  priceSar: z.coerce.number().min(0),
  stockQty: z.coerce.number().int().min(0).default(0),
  unit: z.string().min(1).max(40).default("piece"),
});

export type CreateMerchantProductInput = z.infer<typeof createMerchantProductSchema>;
