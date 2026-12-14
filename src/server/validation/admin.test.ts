import { test } from "node:test";
import assert from "node:assert/strict";
import { branchFormSchema, businessSettingsSchema, canAssignRole, canManageRole, changePasswordSchema, inviteStaffSchema, parsePaymentQuery, parseReportQuery, taxSettingsSchema } from "./admin";

test("role rules: owners are untouchable, admins cannot manage admins, only owners grant admin", () => {
  assert.equal(canManageRole("OWNER", "ADMIN"), true);
  assert.equal(canManageRole("OWNER", "OWNER"), false);
  assert.equal(canManageRole("ADMIN", "OWNER"), false);
  assert.equal(canManageRole("ADMIN", "ADMIN"), false);
  assert.equal(canManageRole("ADMIN", "CASHIER"), true);
  assert.equal(canManageRole("MANAGER", "CASHIER"), false);
  assert.equal(canAssignRole("OWNER", "ADMIN"), true);
  assert.equal(canAssignRole("ADMIN", "ADMIN"), false);
  assert.equal(canAssignRole("ADMIN", "MANAGER"), true);
  assert.equal(canAssignRole("OWNER", "OWNER"), false);
  assert.equal(canAssignRole("MANAGER", "CASHIER"), false);
});

test("invite", () => {
  assert.ok(inviteStaffSchema.safeParse({ email: "Tolu@Kora.com", role: "CASHIER", branchId: "" }).success);
  assert.ok(!inviteStaffSchema.safeParse({ email: "x", role: "CASHIER", branchId: "" }).success);
  assert.ok(!inviteStaffSchema.safeParse({ email: "a@b.co", role: "OWNER", branchId: "" }).success);
});

test("branch form", () => {
  const ok = { name: "Abuja Hub", code: "abj", city: "Abuja", state: "FCT", address: "", phone: "" };
  const r = branchFormSchema.safeParse(ok);
  assert.ok(r.success);
  if (r.success) assert.equal(r.data.code, "ABJ");
  assert.ok(!branchFormSchema.safeParse({ ...ok, code: "A" }).success);
  assert.ok(!branchFormSchema.safeParse({ ...ok, code: "AB CD" }).success);
});

test("business settings validate the time zone and currency", () => {
  const ok = { name: "Kora Apparel Ltd", brandName: "", registrationNumber: "", businessType: "RETAIL", country: "NG", currency: "NGN", timezone: "Africa/Lagos" };
  assert.ok(businessSettingsSchema.safeParse(ok).success);
  assert.ok(!businessSettingsSchema.safeParse({ ...ok, timezone: "Mars/Olympus" }).success);
  assert.ok(!businessSettingsSchema.safeParse({ ...ok, currency: "XXX" }).success);
});

test("tax settings", () => {
  const ok = { taxName: "VAT", taxRate: "7.5", taxInclusive: false, receiptFooter: "" };
  assert.ok(taxSettingsSchema.safeParse(ok).success);
  assert.ok(!taxSettingsSchema.safeParse({ ...ok, taxRate: "101" }).success);
  assert.ok(!taxSettingsSchema.safeParse({ ...ok, taxRate: "-1" }).success);
  assert.ok(!taxSettingsSchema.safeParse({ ...ok, taxRate: "7.555" }).success);
});

test("change password", () => {
  assert.ok(changePasswordSchema.safeParse({ currentPassword: "Stockwell#2026", newPassword: "Another#Pass1" }).success);
  assert.ok(!changePasswordSchema.safeParse({ currentPassword: "Same#Pass123", newPassword: "Same#Pass123" }).success);
  assert.ok(!changePasswordSchema.safeParse({ currentPassword: "x", newPassword: "short" }).success);
});

test("query parsing", () => {
  assert.equal(parsePaymentQuery({ status: "bogus" }).status, "all");
  assert.equal(parseReportQuery({ range: "365" }).range, "365");
  assert.equal(parseReportQuery({ range: "5" }).range, "30");
});
