import { z } from "zod";

/** Money arrives from forms as a string like "28500" or "28500.50". */
export const moneyString = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, "Enter an amount like 28500 or 28500.50");

export const email = z.string().trim().toLowerCase().email("Enter a valid email address");

/** Accepts +234 803 412 8890, 0803 412 8890, etc. Digits and a leading + only after cleanup. */
export const phone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s()-]/g, ""))
  .refine((v) => /^\+?\d{8,15}$/.test(v), "Enter a valid phone number");

export const password = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(128, "Use at most 128 characters");

export const cuid = z.string().min(1);

export const pagination = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});
