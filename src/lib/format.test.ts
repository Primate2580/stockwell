import { test } from "node:test";
import assert from "node:assert/strict";
import { formatAxisMoney, formatPct, formatSignedPct, lastLocalDays, localDay, pctChange, shortDayLabel, timeAgo } from "./format";
import { describeActivity } from "./activity";

test("pctChange and formatting", () => {
  assert.equal(pctChange(116.4, 100)?.toFixed(1), "16.4");
  assert.equal(pctChange(50, 0), null);
  assert.equal(formatSignedPct(16.44), "+16.4%");
  assert.equal(formatSignedPct(-3), "-3.0%");
  assert.equal(formatSignedPct(0), "0.0%");
  assert.equal(formatPct(73.14), "73.1%");
});

test("axis money is compact", () => {
  assert.equal(formatAxisMoney(600_000_000, "NGN"), "₦6.0M");
  assert.equal(formatAxisMoney(45_000_000, "NGN"), "₦450.0K");
  assert.equal(formatAxisMoney(0, "NGN"), "₦0");
});

test("timeAgo", () => {
  const now = new Date("2026-12-04T12:00:00Z");
  assert.equal(timeAgo(new Date("2026-12-04T11:46:00Z"), now), "14 mins ago");
  assert.equal(timeAgo(new Date("2026-12-04T10:00:00Z"), now), "2 hours ago");
  assert.equal(timeAgo(new Date("2026-12-03T11:00:00Z"), now), "Yesterday");
  assert.equal(timeAgo(new Date("2026-11-20T11:00:00Z"), now), "Nov 20");
  assert.equal(timeAgo(new Date("2026-12-04T11:59:40Z"), now), "Just now");
});

test("local days respect the time zone", () => {
  assert.equal(localDay(new Date("2026-12-04T23:30:00Z"), "Africa/Lagos"), "2026-12-05");
  const days = lastLocalDays(3, "UTC", new Date("2026-12-04T12:00:00Z"));
  assert.deepEqual(days, ["2026-12-02", "2026-12-03", "2026-12-04"]);
  assert.equal(shortDayLabel("2026-12-04"), "Dec 4");
});

test("describeActivity", () => {
  const base = { actorName: "Chidi Nwosu", currency: "NGN" };
  assert.deepEqual(describeActivity({ ...base, action: "payout.settled", metadata: { amount: 4_200_000, bank: "Zenith Bank", note: "Automated daily sweep" } }),
    { kind: "payout", title: "₦4,200,000 payout settled to Zenith Bank", detail: "Automated daily sweep" });
  assert.equal(describeActivity({ ...base, action: "stock.low_alert", metadata: { product: "Adire Linen Shirt", left: 6, branch: "Victoria Island" } }).title, "Low-stock alert: Adire Linen Shirt (6 left)");
  assert.equal(describeActivity({ ...base, action: "purchase_order.sent", metadata: { reference: "PO-882", supplier: "Kano Textiles", approvedBy: "Yusuf Bello" } }).title, "Purchase order #PO-882 sent to Kano Textiles");
  assert.equal(describeActivity({ ...base, action: "invitation.accepted", metadata: { name: "Tolu Martins", role: "Cashier" } }).title, "Tolu Martins accepted Cashier invite");
  assert.equal(describeActivity({ ...base, action: "invitation.accepted", metadata: { role: "MANAGER" } }).title, "Chidi Nwosu accepted Store Manager invite");
  assert.equal(describeActivity({ ...base, action: "something.new_thing", metadata: null }).title, "Something new thing");
});

test("describeActivity covers the events the app writes", () => {
  const base = { actorName: "Adaeze Okafor", currency: "NGN" };
  assert.equal(describeActivity({ ...base, action: "staff.invited", metadata: { email: "tolu@x.com", role: "CASHIER" } }).title, "tolu@x.com invited as Cashier / Sales Rep");
  assert.equal(describeActivity({ ...base, action: "category.created", metadata: { name: "Beauty" } }).title, "Category added: Beauty");
  assert.equal(describeActivity({ ...base, action: "stock.adjusted", metadata: { before: 6, after: 12 } }).title, "Stock adjusted (6 \u2192 12)");
  assert.equal(describeActivity({ ...base, action: "stock.transferred", metadata: { reference: "TRF-0001", items: 2 } }).title, "Stock transfer TRF-0001 \u00b7 2 products");
  assert.equal(describeActivity({ ...base, action: "sale.refunded", metadata: { reference: "RFD-0001", amount: "24000.00" } }).title, "Refund RFD-0001 \u00b7 \u20a624,000");
  assert.equal(describeActivity({ ...base, action: "expense.created", metadata: { category: "Rent", amount: "850000" } }).title, "Expense recorded: Rent \u00b7 \u20a6850,000");
});
