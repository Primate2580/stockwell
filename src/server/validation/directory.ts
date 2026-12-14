import { z } from "zod";
import { paymentMethods } from "./pos";

const id = z.string().trim().min(1).max(40);
const optionalId = z.string().trim().max(40);
const phone = z.string().trim().max(30, "That is too long").regex(/^[0-9+()\s-]*$/, "Digits, spaces, + ( ) - only");
const emailOrBlank = z.string().trim().toLowerCase().max(254, "That is too long").refine((v) => v === "" || z.string().email().safeParse(v).success, "Enter a valid email address");

export const customerSchema = z.object({
  name: z.string().trim().min(2, "Enter the customer's name").max(100, "That is too long"),
  phone,
  email: emailOrBlank,
  city: z.string().trim().max(60, "That is too long"),
  notes: z.string().trim().max(500, "Keep it under 500 characters"),
});
export type CustomerInput = z.infer<typeof customerSchema>;

export const supplierSchema = z.object({
  name: z.string().trim().min(2, "Enter the supplier's name").max(100, "That is too long"),
  contactName: z.string().trim().max(100, "That is too long"),
  phone,
  email: emailOrBlank,
  address: z.string().trim().max(200, "That is too long"),
  notes: z.string().trim().max(500, "Keep it under 500 characters"),
});
export type SupplierInput = z.infer<typeof supplierSchema>;

const today = () => new Date().toISOString().slice(0, 10);
const tomorrow = () => new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);

export const expenseSchema = z.object({
  category: z.string().trim().min(1, "Enter a category").max(60, "That is too long"),
  description: z.string().trim().min(1, "Describe the expense").max(200, "That is too long"),
  amount: z.string().trim().regex(/^\d{1,12}(\.\d{1,2})?$/, "Enter an amount like 15000 or 15000.50").refine((v) => Number(v) > 0, "Amount must be above zero"),
  incurredOn: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date").refine((v) => v >= "2000-01-01" && v <= tomorrow(), "That date is not valid"),
  branchId: optionalId,
  supplierId: optionalId,
  paymentMethod: z.enum(["", ...paymentMethods]),
});
export type ExpenseInput = z.infer<typeof expenseSchema>;
export const todayIso = today;

export const categorySchema = z.object({ name: z.string().trim().min(1, "Enter a category name").max(60, "That is too long") });
export type CategoryInput = z.infer<typeof categorySchema>;

export const entityIdSchema = id;

/* ───────────── list queries (URL search params) ───────────── */

const page = z.coerce.number().int().min(1).max(100000).catch(1);
const q = z.string().trim().max(60).catch("");

export const customerQuerySchema = z.object({ q, page, sort: z.enum(["name", "spent", "recent"]).catch("name") });
export const supplierQuerySchema = z.object({ q, page, status: z.enum(["active", "inactive", "all"]).catch("active") });
export const expenseQuerySchema = z.object({
  q, page, category: z.string().trim().max(60).catch(""), range: z.enum(["7", "30", "90", "all"]).catch("30"), branch: z.string().trim().max(40).catch(""),
});
export const orderQuerySchema = z.object({
  q, page, status: z.enum(["all", "COMPLETED", "PARTIALLY_REFUNDED", "REFUNDED", "PENDING", "CANCELLED"]).catch("all"), branch: z.string().trim().max(40).catch(""),
});
export const notificationQuerySchema = z.object({ page, filter: z.enum(["all", "unread"]).catch("all") });

type Params = Record<string, string | string[] | undefined>;
const flat = (p: Params) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
export const parseCustomerQuery = (p: Params) => customerQuerySchema.parse(flat(p));
export const parseSupplierQuery = (p: Params) => supplierQuerySchema.parse(flat(p));
export const parseExpenseQuery = (p: Params) => expenseQuerySchema.parse(flat(p));
export const parseOrderQuery = (p: Params) => orderQuerySchema.parse(flat(p));
export const parseNotificationQuery = (p: Params) => notificationQuerySchema.parse(flat(p));
export type CustomerQuery = z.infer<typeof customerQuerySchema>;
export type SupplierQuery = z.infer<typeof supplierQuerySchema>;
export type ExpenseQuery = z.infer<typeof expenseQuerySchema>;
export type OrderQuery = z.infer<typeof orderQuerySchema>;
export type NotificationQuery = z.infer<typeof notificationQuerySchema>;
