import { z } from "zod";

const id = z.string().trim().min(1).max(40);
const optionalId = z.string().trim().max(40);
const money = z.string().trim().regex(/^\d{1,12}(\.\d{1,2})?$/, "Enter an amount like 28500 or 28500.50");
const wholeNumber = (label: string, max = 1_000_000) =>
  z.string().trim().regex(/^\d{0,7}$/, `${label} must be a whole number`).transform((v) => Number(v || 0)).refine((n) => n <= max, `${label} is too large`);

/* ───────────── product + variants ───────────── */

export const variantSchema = z.object({
  id: optionalId.optional(),
  name: z.string().trim().min(1, "Name the variant (e.g. Default, M, Indigo)").max(80, "That is too long"),
  sku: z.string().trim().min(1, "Enter a SKU").max(40, "That is too long").regex(/^[A-Za-z0-9._-]+$/, "Letters, numbers, - . _ only"),
  barcode: z.string().trim().max(40, "That is too long").regex(/^[A-Za-z0-9-]*$/, "Letters, numbers and - only"),
  costPrice: money,
  sellingPrice: money.refine((v) => Number(v) > 0, "Selling price must be above zero"),
  minStock: wholeNumber("Minimum stock"),
  openingStock: wholeNumber("Opening stock"),
});

export const productSchema = z
  .object({
    name: z.string().trim().min(1, "Enter a product name").max(120, "That is too long"),
    description: z.string().trim().max(500, "Keep it under 500 characters"),
    category: z.string().trim().max(60, "That is too long"),
    supplierId: optionalId,
    taxable: z.boolean(),
    branchId: optionalId,
    variants: z.array(variantSchema).min(1, "Add at least one variant").max(30, "A product can have up to 30 variants"),
  })
  .superRefine((p, ctx) => {
    const skus = new Set<string>();
    const codes = new Set<string>();
    p.variants.forEach((v, i) => {
      const sku = v.sku.toLowerCase();
      if (skus.has(sku)) ctx.addIssue({ code: "custom", path: ["variants", i, "sku"], message: "Duplicate SKU" });
      skus.add(sku);
      if (v.barcode) {
        if (codes.has(v.barcode)) ctx.addIssue({ code: "custom", path: ["variants", i, "barcode"], message: "Duplicate barcode" });
        codes.add(v.barcode);
      }
      if (v.openingStock > 0 && !p.branchId) ctx.addIssue({ code: "custom", path: ["branchId"], message: "Choose the branch that holds the opening stock" });
    });
  });
export type ProductFormInput = z.input<typeof productSchema>;
export type ProductInput = z.output<typeof productSchema>;

/* ───────────── stock adjustment ───────────── */

export const adjustmentReasons = ["PURCHASE", "RETURN", "ADJUSTMENT", "DAMAGE"] as const;
export const adjustmentModes = ["ADD", "REMOVE", "SET"] as const;

export const adjustmentSchema = z
  .object({
    variantId: id,
    branchId: id,
    reason: z.enum(adjustmentReasons),
    mode: z.enum(adjustmentModes),
    quantity: z.string().trim().regex(/^\d{1,7}$/, "Enter a whole number").transform(Number),
    note: z.string().trim().max(200, "Keep it under 200 characters"),
  })
  .superRefine((a, ctx) => {
    if ((a.reason === "PURCHASE" || a.reason === "RETURN") && a.mode !== "ADD") ctx.addIssue({ code: "custom", path: ["mode"], message: "Received stock and returns add to stock" });
    if (a.reason === "DAMAGE" && a.mode !== "REMOVE") ctx.addIssue({ code: "custom", path: ["mode"], message: "Damaged stock is removed from stock" });
    if (a.mode !== "SET" && a.quantity < 1) ctx.addIssue({ code: "custom", path: ["quantity"], message: "Enter a quantity above zero" });
  });
export type AdjustmentFormInput = z.input<typeof adjustmentSchema>;
export type AdjustmentInput = z.output<typeof adjustmentSchema>;

/* ───────────── branch transfer ───────────── */

export const transferSchema = z
  .object({
    fromBranchId: id,
    toBranchId: id,
    note: z.string().trim().max(200, "Keep it under 200 characters"),
    items: z
      .array(z.object({ variantId: id, quantity: z.string().trim().regex(/^[1-9]\d{0,6}$/, "Enter a whole number above zero").transform(Number) }))
      .min(1, "Add at least one product")
      .max(50, "Transfer up to 50 products at a time"),
  })
  .superRefine((t, ctx) => {
    if (t.fromBranchId === t.toBranchId) ctx.addIssue({ code: "custom", path: ["toBranchId"], message: "Choose a different destination branch" });
    const seen = new Set<string>();
    t.items.forEach((it, i) => {
      if (seen.has(it.variantId)) ctx.addIssue({ code: "custom", path: ["items", i, "variantId"], message: "This product is already in the list" });
      seen.add(it.variantId);
    });
  });
export type TransferFormInput = z.input<typeof transferSchema>;
export type TransferInput = z.output<typeof transferSchema>;

/* ───────────── CSV import ───────────── */

export const importSchema = z.object({
  csv: z.string().min(1, "Choose a CSV file").max(1_000_000, "That file is too large (1 MB limit)"),
  branchId: optionalId,
  dryRun: z.boolean(),
});
export type ImportInput = z.infer<typeof importSchema>;
