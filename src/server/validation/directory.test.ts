import { test } from "node:test";
import assert from "node:assert/strict";
import { categorySchema, customerSchema, expenseSchema, parseCustomerQuery, parseExpenseQuery, parseNotificationQuery, supplierSchema } from "./directory";

test("customer", () => {
  assert.ok(customerSchema.safeParse({ name: "Chinedu Eze", phone: "+234 803 412 8890", email: "", city: "Lekki", notes: "" }).success);
  assert.ok(!customerSchema.safeParse({ name: "C", phone: "", email: "", city: "", notes: "" }).success);
  assert.ok(!customerSchema.safeParse({ name: "Chinedu", phone: "call me", email: "", city: "", notes: "" }).success);
  assert.ok(!customerSchema.safeParse({ name: "Chinedu", phone: "", email: "nope", city: "", notes: "" }).success);
  assert.equal(customerSchema.parse({ name: " Ada ", phone: "", email: " ADA@X.COM ", city: "", notes: "" }).email, "ada@x.com");
});

test("supplier", () => {
  assert.ok(supplierSchema.safeParse({ name: "Kano Textiles Ltd", contactName: "", phone: "", email: "", address: "", notes: "" }).success);
  assert.ok(!supplierSchema.safeParse({ name: "", contactName: "", phone: "", email: "", address: "", notes: "" }).success);
});

test("expense", () => {
  const ok = { category: "Rent", description: "Shop rent, December", amount: "850000", incurredOn: "2026-12-01", branchId: "", supplierId: "", paymentMethod: "TRANSFER" };
  assert.ok(expenseSchema.safeParse(ok).success);
  assert.ok(!expenseSchema.safeParse({ ...ok, amount: "0" }).success);
  assert.ok(!expenseSchema.safeParse({ ...ok, amount: "-5" }).success);
  assert.ok(!expenseSchema.safeParse({ ...ok, incurredOn: "2099-01-01" }).success);
  assert.ok(!expenseSchema.safeParse({ ...ok, incurredOn: "yesterday" }).success);
  assert.ok(!expenseSchema.safeParse({ ...ok, paymentMethod: "CRYPTO" }).success);
  assert.ok(expenseSchema.safeParse({ ...ok, paymentMethod: "" }).success);
});

test("category and query parsing", () => {
  assert.ok(!categorySchema.safeParse({ name: "  " }).success);
  assert.equal(parseCustomerQuery({ sort: "bogus", page: "0" }).sort, "name");
  assert.equal(parseExpenseQuery({}).range, "30");
  assert.equal(parseExpenseQuery({ range: "all" }).range, "all");
  assert.equal(parseNotificationQuery({ filter: "unread" }).filter, "unread");
});
