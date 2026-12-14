import { z } from "zod";

const id = z.string().trim().min(1).max(40);
const money = z.string().trim().regex(/^\d{1,12}(\.\d{1,2})?$/, "Enter an amount like 28500 or 28500.50");

export const paymentMethods = ["CASH", "TRANSFER", "CARD", "OTHER"] as const;

export const saleSchema = z.object({
  branchId: id,
  customerId: z.string().trim().max(40).nullable(),
  lines: z
    .array(z.object({ variantId: id, quantity: z.number().int().min(1).max(9999) }))
    .min(1, "Add at least one item")
    .max(100, "A sale can have up to 100 lines")
    .superRefine((lines, ctx) => {
      const seen = new Set<string>();
      lines.forEach((l, i) => {
        if (seen.has(l.variantId)) ctx.addIssue({ code: "custom", path: [i, "variantId"], message: "Duplicate line" });
        seen.add(l.variantId);
      });
    }),
  discount: z.discriminatedUnion("type", [
    z.object({ type: z.literal("NONE") }),
    z.object({ type: z.literal("PERCENT"), value: z.number().min(0.01).max(100) }),
    z.object({ type: z.literal("FIXED"), value: money }),
  ]),
  payments: z
    .array(
      z.object({
        method: z.enum(paymentMethods),
        amount: money,
        cardBrand: z.string().trim().max(20).optional(),
        cardLast4: z.string().trim().regex(/^(\d{4})?$/, "Last 4 digits only").optional(),
      }),
    )
    .min(1, "Choose how the customer is paying")
    .max(4, "Split across at most 4 payments"),
  cashTendered: money.optional(),
});
export type SaleInput = z.infer<typeof saleSchema>;

export const refundSchema = z.object({
  orderId: id,
  reason: z.string().trim().max(200, "Keep it under 200 characters"),
  items: z
    .array(z.object({ orderItemId: id, quantity: z.number().int().min(1).max(9999), restock: z.boolean() }))
    .min(1, "Choose at least one item to refund")
    .max(100)
    .superRefine((items, ctx) => {
      const seen = new Set<string>();
      items.forEach((it, i) => {
        if (seen.has(it.orderItemId)) ctx.addIssue({ code: "custom", path: [i, "orderItemId"], message: "Duplicate item" });
        seen.add(it.orderItemId);
      });
    }),
});
export type RefundInput = z.infer<typeof refundSchema>;

export const newCustomerSchema = z.object({
  name: z.string().trim().min(2, "Enter the customer's name").max(100, "That is too long"),
  phone: z.string().trim().max(30, "That is too long").regex(/^[0-9+()\s-]*$/, "Digits, spaces, + ( ) - only"),
  email: z.string().trim().toLowerCase().max(254).refine((v) => v === "" || z.string().email().safeParse(v).success, "Enter a valid email address"),
});
export type NewCustomerInput = z.infer<typeof newCustomerSchema>;

export const emailReceiptSchema = z.object({ orderId: id, to: z.string().trim().toLowerCase().email("Enter a valid email address").max(254) });

export const historyQuerySchema = z.object({
  tab: z.enum(["sale", "history"]).catch("sale"),
  q: z.string().trim().max(60).catch(""),
  status: z.enum(["all", "COMPLETED", "PARTIALLY_REFUNDED", "REFUNDED", "PENDING", "CANCELLED"]).catch("all"),
  page: z.coerce.number().int().min(1).max(100000).catch(1),
  branch: z.string().trim().max(40).catch(""),
});
export type HistoryQuery = z.infer<typeof historyQuerySchema>;
export const parseHistoryQuery = (params: Record<string, string | string[] | undefined>): HistoryQuery =>
  historyQuerySchema.parse(Object.fromEntries(Object.entries(params).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])));
