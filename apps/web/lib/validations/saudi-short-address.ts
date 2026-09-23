import { z } from "zod";

/** SPL National Address short code: 4 letters + 4 digits (e.g. RRME3911). */
export const saudiShortAddressSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/\s/g, "").toUpperCase())
  .refine(
    (v) => /^[A-Z]{4}\d{4}$/.test(v),
    "Enter a valid short address (4 letters + 4 digits, e.g. RRME3911)"
  );

export type SaudiShortAddress = z.infer<typeof saudiShortAddressSchema>;
