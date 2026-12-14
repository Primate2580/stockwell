import { test } from "node:test";
import assert from "node:assert/strict";
import { emailReceiptSchema, newCustomerSchema, parseHistoryQuery, refundSchema, saleSchema } from "./pos";

const sale = { branchId: "b", customerId: null, lines: [{ variantId: "v1", quantity: 2 }], discount: { type: "NONE" }, payments: [{ method: "CASH", amount: "56438" }] };

test("valid sale passes", () => assert.ok(saleSchema.safeParse(sale).success));

test("sale rejects empty cart, duplicate lines, bad money, bad discounts", () => {
  assert.ok(!saleSchema.safeParse({ ...sale, lines: [] }).success);
  assert.ok(!saleSchema.safeParse({ ...sale, lines: [{ variantId: "v1", quantity: 1 }, { variantId: "v1", quantity: 1 }] }).success);
  assert.ok(!saleSchema.safeParse({ ...sale, lines: [{ variantId: "v1", quantity: 0 }] }).success);
  assert.ok(!saleSchema.safeParse({ ...sale, lines: [{ variantId: "v1", quantity: 1.5 }] }).success);
  assert.ok(!saleSchema.safeParse({ ...sale, payments: [{ method: "CASH", amount: "-5" }] }).success);
  assert.ok(!saleSchema.safeParse({ ...sale, payments: [] }).success);
  assert.ok(!saleSchema.safeParse({ ...sale, payments: [{ method: "CRYPTO", amount: "5" }] }).success);
  assert.ok(!saleSchema.safeParse({ ...sale, discount: { type: "PERCENT", value: 120 } }).success);
  assert.ok(saleSchema.safeParse({ ...sale, discount: { type: "PERCENT", value: 10 } }).success);
  assert.ok(saleSchema.safeParse({ ...sale, discount: { type: "FIXED", value: "500" } }).success);
  assert.ok(!saleSchema.safeParse({ ...sale, payments: [{ method: "CARD", amount: "100", cardLast4: "12ab" }] }).success);
  assert.ok(saleSchema.safeParse({ ...sale, payments: [{ method: "CARD", amount: "100", cardLast4: "1234", cardBrand: "Visa" }] }).success);
});

test("refund needs items and unique lines", () => {
  const ok = { orderId: "o", reason: "", items: [{ orderItemId: "i1", quantity: 1, restock: true }] };
  assert.ok(refundSchema.safeParse(ok).success);
  assert.ok(!refundSchema.safeParse({ ...ok, items: [] }).success);
  assert.ok(!refundSchema.safeParse({ ...ok, items: [ok.items[0], ok.items[0]] }).success);
});

test("customer and receipt email", () => {
  assert.ok(newCustomerSchema.safeParse({ name: "Chinedu Eze", phone: "+234 803 412 8890", email: "" }).success);
  assert.ok(!newCustomerSchema.safeParse({ name: "C", phone: "", email: "" }).success);
  assert.ok(!newCustomerSchema.safeParse({ name: "Chinedu", phone: "abc", email: "" }).success);
  assert.ok(!emailReceiptSchema.safeParse({ orderId: "o", to: "nope" }).success);
});

test("history query falls back safely", () => {
  const q = parseHistoryQuery({ tab: "x", status: "REFUNDED", page: "0" });
  assert.equal(q.tab, "sale");
  assert.equal(q.status, "REFUNDED");
  assert.equal(q.page, 1);
});
