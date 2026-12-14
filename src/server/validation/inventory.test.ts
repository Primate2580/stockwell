import { test } from "node:test";
import assert from "node:assert/strict";
import { adjustmentSchema, importSchema, productSchema, transferSchema } from "./inventory";
import { zodFieldErrors } from "./errors";

const variant = { name: "Default", sku: "KRA-104", barcode: "615110004821", costPrice: "17100", sellingPrice: "28500", minStock: "15", openingStock: "" };
const product = { name: "Adire Linen Shirt", description: "", category: "Apparel", supplierId: "", taxable: true, branchId: "", variants: [variant] };

test("product accepts a valid form and converts numbers", () => {
  const r = productSchema.safeParse(product);
  assert.ok(r.success);
  if (r.success) { assert.equal(r.data.variants[0]!.minStock, 15); assert.equal(r.data.variants[0]!.openingStock, 0); }
});

test("product needs a branch for opening stock and unique SKUs", () => {
  const a = productSchema.safeParse({ ...product, variants: [{ ...variant, openingStock: "6" }] });
  assert.ok(!a.success);
  if (!a.success) assert.ok("branchId" in zodFieldErrors(a.error));
  const b = productSchema.safeParse({ ...product, variants: [variant, { ...variant, name: "M", sku: "kra-104", barcode: "" }] });
  assert.ok(!b.success);
  if (!b.success) assert.ok("variants.1.sku" in zodFieldErrors(b.error));
  assert.ok(!productSchema.safeParse({ ...product, variants: [{ ...variant, sellingPrice: "0" }] }).success);
  assert.ok(!productSchema.safeParse({ ...product, variants: [] }).success);
});

test("adjustment rules", () => {
  const base = { variantId: "v", branchId: "b", note: "" };
  assert.ok(adjustmentSchema.safeParse({ ...base, reason: "PURCHASE", mode: "ADD", quantity: "20" }).success);
  assert.ok(!adjustmentSchema.safeParse({ ...base, reason: "PURCHASE", mode: "REMOVE", quantity: "20" }).success);
  assert.ok(!adjustmentSchema.safeParse({ ...base, reason: "DAMAGE", mode: "ADD", quantity: "2" }).success);
  assert.ok(!adjustmentSchema.safeParse({ ...base, reason: "ADJUSTMENT", mode: "ADD", quantity: "0" }).success);
  assert.ok(adjustmentSchema.safeParse({ ...base, reason: "ADJUSTMENT", mode: "SET", quantity: "0" }).success);
  assert.ok(!adjustmentSchema.safeParse({ ...base, reason: "ADJUSTMENT", mode: "SET", quantity: "-1" }).success);
});

test("transfer rules", () => {
  const ok = { fromBranchId: "a", toBranchId: "b", note: "", items: [{ variantId: "v1", quantity: "5" }] };
  assert.ok(transferSchema.safeParse(ok).success);
  assert.ok(!transferSchema.safeParse({ ...ok, toBranchId: "a" }).success);
  assert.ok(!transferSchema.safeParse({ ...ok, items: [] }).success);
  assert.ok(!transferSchema.safeParse({ ...ok, items: [{ variantId: "v1", quantity: "0" }] }).success);
  assert.ok(!transferSchema.safeParse({ ...ok, items: [ok.items[0]!, ok.items[0]!] }).success);
});

test("import limits", () => {
  assert.ok(importSchema.safeParse({ csv: "a", branchId: "", dryRun: true }).success);
  assert.ok(!importSchema.safeParse({ csv: "", branchId: "", dryRun: true }).success);
});
