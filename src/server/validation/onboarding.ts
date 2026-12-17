import { z } from "zod";
import { countryCodes, currencyCodes } from "@/config/locale";
import { moneyString } from "./common";

export const businessTypes = ["RETAIL", "FOOD_HOSPITALITY", "WHOLESALE", "SERVICES", "PRINTING_PRESS"] as const;
export type OnboardingBusinessType = (typeof businessTypes)[number];

/** Roles that can be offered at invite time. OWNER is never invited. */
export const inviteRoles = ["MANAGER", "FINANCE", "CASHIER", "ADMIN"] as const;
export type InviteRole = (typeof inviteRoles)[number];

export const businessProfileSchema = z.object({
  name: z.string().trim().min(2, "Enter your registered business name").max(120, "That is too long"),
  registrationNumber: z.string().trim().max(40, "That is too long"),
  businessType: z.enum(businessTypes, { errorMap: () => ({ message: "Choose a business type" }) }),
  country: z.enum(countryCodes, { errorMap: () => ({ message: "Choose a country" }) }),
  currency: z.enum(currencyCodes, { errorMap: () => ({ message: "Choose a currency" }) }),
});
export type BusinessProfileInput = z.infer<typeof businessProfileSchema>;

export const branchSchema = z.object({
  name: z.string().trim().min(2, "Enter a branch name").max(80, "That is too long"),
  cityState: z.string().trim().min(2, "Enter the city and state").max(120, "That is too long"),
});
export type BranchInput = z.infer<typeof branchSchema>;

const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "That is too long")
  .refine((v) => v === "" || z.string().email().safeParse(v).success, "Enter a valid email address");

export const inviteRowSchema = z.object({
  email: optionalEmail,
  role: z.enum(inviteRoles),
});
export type InviteRow = z.infer<typeof inviteRowSchema>;

export const invitesSchema = z.array(inviteRowSchema).max(10, "You can invite up to 10 people now").superRefine((rows, ctx) => {
  const seen = new Set<string>();
  rows.forEach((row, i) => {
    if (!row.email) return;
    if (seen.has(row.email)) ctx.addIssue({ code: "custom", path: [i, "email"], message: "This email is already in the list" });
    seen.add(row.email);
  });
});

export const starterProductSchema = z
  .object({
    name: z.string().trim().max(120, "That is too long"),
    sku: z.string().trim().max(40, "That is too long"),
    price: z.string().trim(),
    stock: z.string().trim(),
  })
  .superRefine((row, ctx) => {
    if (!row.name && !row.sku && !row.price && !row.stock) return; // blank rows are ignored
    if (!row.name) ctx.addIssue({ code: "custom", path: ["name"], message: "Enter a product name" });
    if (!row.sku) ctx.addIssue({ code: "custom", path: ["sku"], message: "Enter a SKU" });
    else if (!/^[A-Za-z0-9._-]+$/.test(row.sku)) ctx.addIssue({ code: "custom", path: ["sku"], message: "Letters, numbers, - . _ only" });
    if (!moneyString.safeParse(row.price).success || Number(row.price) <= 0) ctx.addIssue({ code: "custom", path: ["price"], message: "Enter a price" });
    if (row.stock !== "" && !/^\d{1,7}$/.test(row.stock)) ctx.addIssue({ code: "custom", path: ["stock"], message: "Whole number" });
  });
export type StarterProductInput = z.infer<typeof starterProductSchema>;

export const productsSchema = z.array(starterProductSchema).max(50, "Add up to 50 products now; import the rest later").superRefine((rows, ctx) => {
  const seen = new Set<string>();
  rows.forEach((row, i) => {
    const sku = row.sku.toLowerCase();
    if (!sku) return;
    if (seen.has(sku)) ctx.addIssue({ code: "custom", path: [i, "sku"], message: "Duplicate SKU" });
    seen.add(sku);
  });
});

const wholeNumber = z.string().trim().regex(/^\d{0,6}$/, "Whole number");

export const starterPaperSchema = z
  .object({ gsm: z.string().trim(), size: z.string().trim().max(30, "That is too long"), reams: wholeNumber, lowAt: wholeNumber })
  .superRefine((row, ctx) => {
    if (!row.gsm && !row.reams) return; // blank rows are ignored
    if (!/^\d{2,4}$/.test(row.gsm) || Number(row.gsm) < 20 || Number(row.gsm) > 1000) ctx.addIssue({ code: "custom", path: ["gsm"], message: "20 to 1000" });
    if (!row.size) ctx.addIssue({ code: "custom", path: ["size"], message: "Enter a size" });
  });
export type StarterPaperInput = z.infer<typeof starterPaperSchema>;

export const papersSchema = z.array(starterPaperSchema).max(30).superRefine((rows, ctx) => {
  const seen = new Set<string>();
  rows.forEach((row, i) => {
    if (!row.gsm) return;
    const key = `${Number(row.gsm)}|${row.size.toLowerCase()}`;
    if (seen.has(key)) ctx.addIssue({ code: "custom", path: [i, "gsm"], message: "Already listed" });
    seen.add(key);
  });
});
export const paperStepSchema = z.object({ papers: papersSchema });

/** Step 2 of the wizard: the first branch plus optional invitations. */
export const branchStepSchema = z.object({ branch: branchSchema, invites: invitesSchema });

/** Step 3 of the wizard: starter products. */
export const inventoryStepSchema = z.object({ products: productsSchema });

export const onboardingSchema = z.object({
  profile: businessProfileSchema,
  branch: branchSchema,
  invites: invitesSchema,
  products: productsSchema,
  papers: papersSchema.default([]),
});
export type OnboardingInput = z.infer<typeof onboardingSchema>;

export const nonEmptyInvites = (rows: InviteRow[]) => rows.filter((r) => r.email !== "");
export const nonEmptyProducts = (rows: StarterProductInput[]) => rows.filter((r) => r.name || r.sku || r.price || r.stock);

/** "Victoria Island, Lagos" -> { city: "Victoria Island", state: "Lagos" }. One word -> city only. */
export function splitCityState(value: string): { city: string; state: string | null } {
  const parts = value.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length <= 1) return { city: parts[0] ?? value.trim(), state: null };
  return { city: parts.slice(0, -1).join(", "), state: parts[parts.length - 1]! };
}
