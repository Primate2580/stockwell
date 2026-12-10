import { test } from "node:test";
import assert from "node:assert/strict";
import { calcTotals, fromMinor, toMinor, formatMoney } from "./money";

test("toMinor / fromMinor round-trip", () => {
  assert.equal(toMinor("28500"), 2850000);
  assert.equal(toMinor("28500.5"), 2850050);
  assert.equal(toMinor(19.99), 1999);
  assert.equal(fromMinor(2850050), "28500.50");
  assert.equal(fromMinor(5), "0.05");
});

test("POS design: ₦28,500 + ₦24,000, 7.5% VAT -> ₦3,938 tax, ₦56,438 total", () => {
  const t = calcTotals({
    lines: [
      { unitPrice: toMinor(28500), quantity: 1, taxable: true },
      { unitPrice: toMinor(24000), quantity: 1, taxable: true },
    ],
    discount: { type: "NONE" },
    taxRate: 7.5,
    taxInclusive: false,
  });
  assert.equal(t.subtotal, toMinor(52500));
  assert.equal(t.taxAmount, toMinor(3938));
  assert.equal(t.total, toMinor(56438));
});

test("percentage discount reduces the tax base", () => {
  const t = calcTotals({
    lines: [{ unitPrice: toMinor(52500), quantity: 1, taxable: true }],
    discount: { type: "PERCENT", value: 10 },
    taxRate: 7.5,
    taxInclusive: false,
  });
  assert.equal(t.discountAmount, toMinor(5250));
  assert.equal(t.taxAmount, toMinor(3544)); // 47,250 * 7.5% = 3,543.75 -> 3,544
  assert.equal(t.total, toMinor(50794));
});

test("non-taxable lines are excluded from tax", () => {
  const t = calcTotals({
    lines: [
      { unitPrice: toMinor(10000), quantity: 2, taxable: true },
      { unitPrice: toMinor(5000), quantity: 1, taxable: false },
    ],
    discount: { type: "NONE" },
    taxRate: 7.5,
    taxInclusive: false,
  });
  assert.equal(t.taxAmount, toMinor(1500));
  assert.equal(t.total, toMinor(26500));
});

test("tax-inclusive pricing does not add tax to the total", () => {
  const t = calcTotals({
    lines: [{ unitPrice: toMinor(10750), quantity: 1, taxable: true }],
    discount: { type: "NONE" },
    taxRate: 7.5,
    taxInclusive: true,
  });
  assert.equal(t.total, toMinor(10750));
  assert.equal(t.taxAmount, toMinor(750));
});

test("fixed discount can never exceed the subtotal", () => {
  const t = calcTotals({
    lines: [{ unitPrice: toMinor(1000), quantity: 1, taxable: true }],
    discount: { type: "FIXED", value: toMinor(5000) },
    taxRate: 7.5,
    taxInclusive: false,
  });
  assert.equal(t.discountAmount, toMinor(1000));
  assert.equal(t.total, 0);
});

test("formatMoney uses the naira sign", () => {
  assert.match(formatMoney(toMinor(28500)), /₦28,500$/);
  assert.match(formatMoney(toMinor("425000.00"), { fractionDigits: 2 }), /₦425,000\.00$/);
});
