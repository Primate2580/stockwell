import { z } from "zod";

const id = z.string().min(1).max(40);
const count = z.coerce.number({ invalid_type_error: "Enter a number" }).int("Whole numbers only").min(0, "Cannot be negative").max(1_000_000, "That is too large");

export const newPaperSchema = z.object({
  branchId: id,
  gsm: z.coerce.number().int("Whole numbers only").min(20, "Between 20 and 1000").max(1000, "Between 20 and 1000"),
  size: z.string().trim().min(1, "Enter a sheet size").max(30, "That is too long"),
  label: z.string().trim().max(40, "That is too long").default(""),
  reams: count,
  lowAt: count,
});

/** SUPPLY adds, USAGE removes, COUNT replaces the figure with what was physically counted. */
export const paperMoveSchema = z
  .object({ paperId: id, type: z.enum(["SUPPLY", "USAGE", "COUNT"]), quantity: count, note: z.string().trim().max(200).default("") })
  .refine((v) => v.type === "COUNT" || v.quantity > 0, { path: ["quantity"], message: "Enter at least 1" });

export const paperSettingsSchema = z.object({ paperId: id, lowAt: count, isActive: z.boolean() });

export const isLow = (reams: number, lowAt: number) => reams <= lowAt;
/** True only when this change is what took the paper into the low zone, so people are told once. */
export const becameLow = (before: number, after: number, lowAt: number) => !isLow(before, lowAt) && isLow(after, lowAt);
