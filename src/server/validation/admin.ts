import { z } from "zod";
import { businessTypes } from "./onboarding";
import { countryCodes, currencyCodes } from "@/config/locale";
import { password } from "./common";

const id = z.string().trim().min(1).max(40);
const optionalId = z.string().trim().max(40);
const emailField = z.string().trim().toLowerCase().max(254).email("Enter a valid email address");
const phone = z.string().trim().max(30, "That is too long").regex(/^[0-9+()\s-]*$/, "Digits, spaces, + ( ) - only");

/* ───────────── staff ───────────── */

export const staffRoles = ["ADMIN", "MANAGER", "FINANCE", "CASHIER"] as const;
export type InvitableRole = (typeof staffRoles)[number];
export const inviteStaffSchema = z.object({ email: emailField, role: z.enum(staffRoles), branchId: optionalId });
export const changeRoleSchema = z.object({ membershipId: id, role: z.enum(staffRoles) });
export const branchAccessSchema = z.object({ membershipId: id, branchIds: z.array(id).max(50) });
export const membershipStatusSchema = z.object({ membershipId: id, active: z.boolean() });
export type InviteStaffInput = z.infer<typeof inviteStaffSchema>;

/** Who may change whom. Owners are untouchable, nobody edits themselves, admins cannot manage admins. */
const RANK = { OWNER: 4, ADMIN: 3, MANAGER: 2, FINANCE: 2, CASHIER: 2 } as const;
export type StaffRole = keyof typeof RANK;

export function canManageRole(actor: StaffRole, target: StaffRole): boolean {
  if (target === "OWNER") return false;
  return RANK[actor] > RANK[target];
}
export function canAssignRole(actor: StaffRole, role: StaffRole): boolean {
  if (role === "OWNER") return false;
  if (role === "ADMIN") return actor === "OWNER";
  return RANK[actor] >= RANK.ADMIN;
}

/* ───────────── branches ───────────── */

export const branchFormSchema = z.object({
  name: z.string().trim().min(2, "Enter a branch name").max(80, "That is too long"),
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{2,8}$/, "2 to 8 letters or numbers"),
  city: z.string().trim().max(60, "That is too long"),
  state: z.string().trim().max(60, "That is too long"),
  address: z.string().trim().max(200, "That is too long"),
  phone,
});
export type BranchFormInput = z.infer<typeof branchFormSchema>;

/* ───────────── settings ───────────── */

export const businessSettingsSchema = z.object({
  name: z.string().trim().min(2, "Enter the business name").max(120, "That is too long"),
  brandName: z.string().trim().max(60, "That is too long"),
  registrationNumber: z.string().trim().max(40, "That is too long"),
  businessType: z.enum([...businessTypes, "MARKETPLACE"]),
  country: z.enum(countryCodes),
  currency: z.enum(currencyCodes),
  timezone: z.string().trim().min(1, "Choose a time zone").max(60).refine((tz) => {
    try { new Intl.DateTimeFormat("en", { timeZone: tz }); return true; } catch { return false; }
  }, "That time zone is not valid"),
});
export type BusinessSettingsInput = z.infer<typeof businessSettingsSchema>;

export const taxSettingsSchema = z.object({
  taxName: z.string().trim().min(1, "Enter a name such as VAT").max(30, "That is too long"),
  taxRate: z.string().trim().regex(/^\d{1,3}(\.\d{1,2})?$/, "Enter a rate like 7.5").refine((v) => Number(v) <= 100, "A rate cannot be above 100%"),
  taxInclusive: z.boolean(),
  receiptFooter: z.string().trim().max(200, "Keep it under 200 characters"),
});
export type TaxSettingsInput = z.infer<typeof taxSettingsSchema>;

export const profileSchema = z.object({
  firstName: z.string().trim().min(1, "Enter your first name").max(60, "That is too long"),
  lastName: z.string().trim().min(1, "Enter your last name").max(60, "That is too long"),
  phone,
});
export type ProfileInput = z.infer<typeof profileSchema>;

export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1, "Enter your current password").max(128), newPassword: password })
  .refine((v) => v.currentPassword !== v.newPassword, { path: ["newPassword"], message: "Choose a password you have not used just now" });
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

/* ───────────── list queries ───────────── */

const page = z.coerce.number().int().min(1).max(100000).catch(1);
type Params = Record<string, string | string[] | undefined>;
const flat = (p: Params) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));

export const paymentQuerySchema = z.object({
  page, q: z.string().trim().max(60).catch(""), status: z.enum(["all", "SETTLED", "PENDING", "FAILED", "REFUNDED"]).catch("all"), branch: z.string().trim().max(40).catch(""),
});
export const reportQuerySchema = z.object({ range: z.enum(["7", "30", "90", "365"]).catch("30"), branch: z.string().trim().max(40).catch("") });
export type PaymentQuery = z.infer<typeof paymentQuerySchema>;
export type ReportQuery = z.infer<typeof reportQuerySchema>;
export const parsePaymentQuery = (p: Params) => paymentQuerySchema.parse(flat(p));
export const parseReportQuery = (p: Params) => reportQuerySchema.parse(flat(p));
