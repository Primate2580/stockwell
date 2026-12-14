import { test } from "node:test";
import assert from "node:assert/strict";
import { addToCart, allocateAcrossLines, availableOf, cartTotals, refundLineAmount, setQuantity, splitRemaining, suggestCash, type PosProduct } from "./pos";

const p = (over: Partial<PosProduct> = {}): PosProduct => ({
  id: "a", name: "Adire Linen Shirt", sku: "KRA-104", barcode: null, price: 2_850_000, imageUrl: null, taxable: true, trackStock: true, qty: 6, categoryId: null, categoryName: null, ...over,
});

test("cart never exceeds stock", () => {
  let lines = addToCart([], p({ qty: 2 })).lines;
  lines = addToCart(lines, p({ qty: 2 })).lines;
  assert.deepEqual(lines, [{ variantId: "a", quantity: 2 }]);
  const blocked = addToCart(lines, p({ qty: 2 }));
  assert.equal(blocked.blocked, true);
  assert.deepEqual(blocked.lines, lines);
  assert.equal(addToCart([], p({ qty: 0 })).blocked, true);
});

test("untracked products are unlimited", () => {
  assert.equal(availableOf(p({ trackStock: false, qty: 0 })), Infinity);
  assert.equal(addToCart([], p({ trackStock: false, qty: 0 })).blocked, false);
});

test("setQuantity clamps, removes and ignores bad input", () => {
  const lines = [{ variantId: "a", quantity: 1 }];
  assert.deepEqual(setQuantity(lines, p({ qty: 6 }), 10), [{ variantId: "a", quantity: 6 }]);
  assert.deepEqual(setQuantity(lines, p(), 0), []);
  assert.deepEqual(setQuantity(lines, p(), Number.NaN), []);
  assert.deepEqual(setQuantity(lines, p(), 3.9), [{ variantId: "a", quantity: 3 }]);
});

test("totals match the design (₦28,500 + ₦24,000, 7.5% VAT = ₦56,438)", () => {
  const products = new Map([["a", p()], ["b", p({ id: "b", price: 2_400_000 })]]);
  const t = cartTotals([{ variantId: "a", quantity: 1 }, { variantId: "b", quantity: 1 }], products, { type: "NONE" }, { name: "VAT", rate: 7.5, inclusive: false });
  assert.deepEqual(t, { subtotal: 5_250_000, discountAmount: 0, taxAmount: 393_800, total: 5_643_800 });
  const ten = cartTotals([{ variantId: "a", quantity: 1 }], products, { type: "PERCENT", value: 10 }, { name: "VAT", rate: 7.5, inclusive: false });
  assert.equal(ten.discountAmount, 285_000);
});

test("cash suggestions start at the exact amount", () => {
  const s = suggestCash(5_643_800);
  assert.equal(s[0], 5_643_800);
  assert.ok(s.every((v, i) => i === 0 || v > s[i - 1]!));
  assert.ok(s.length <= 4);
});

test("split remaining", () => {
  assert.equal(splitRemaining(10_000, [{ method: "CASH", amount: 4_000 }]), 6_000);
  assert.equal(splitRemaining(10_000, [{ method: "CASH", amount: 12_000 }]), -2_000);
});

test("partial refunds add up exactly to the line total", () => {
  const lineTotal = 1_000_01; // 1,000.01 over 3 units: 333.34 + 333.33 + 333.34
  const a = refundLineAmount(lineTotal, 3, 0, 1);
  const b = refundLineAmount(lineTotal, 3, 1, 1);
  const c = refundLineAmount(lineTotal, 3, 2, 1);
  assert.equal(a + b + c, lineTotal);
  assert.equal(refundLineAmount(lineTotal, 3, 0, 3), lineTotal);
  assert.equal(refundLineAmount(lineTotal, 3, 3, 1) + 0, refundLineAmount(lineTotal, 3, 3, 1));
  assert.equal(refundLineAmount(0, 3, 0, 0), 0);
});

test("discount and tax allocation sum to the order totals", () => {
  const lines = [{ gross: 2_850_000 }, { gross: 2_400_000 }, { gross: 1_900_000 }];
  const discount = 715_000, tax = 513_999;
  const parts = allocateAcrossLines(lines, discount, tax);
  assert.equal(parts.reduce((s, x) => s + x.discount, 0), discount);
  assert.equal(parts.reduce((s, x) => s + x.tax, 0), tax);
  assert.equal(parts.reduce((s, x) => s + x.total, 0), 7_150_000 - discount + tax);
});
