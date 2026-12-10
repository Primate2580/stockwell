import { test } from "node:test";
import assert from "node:assert/strict";
import { can, canUseBranch, assertCan, AccessError, type TenantContext } from "./permissions";

const ctx = (role: TenantContext["role"], branchIds: string[] | null = null): TenantContext => ({
  userId: "u1", businessId: "b1", role, branchIds,
});

test("cashiers can sell but not adjust stock or manage staff", () => {
  assert.equal(can(ctx("CASHIER"), "pos.sell"), true);
  assert.equal(can(ctx("CASHIER"), "inventory.adjust"), false);
  assert.equal(can(ctx("CASHIER"), "staff.manage"), false);
  assert.throws(() => assertCan(ctx("CASHIER"), "pos.refund"), AccessError);
});

test("finance sees money screens but cannot sell", () => {
  assert.equal(can(ctx("FINANCE"), "payouts.manage"), true);
  assert.equal(can(ctx("FINANCE"), "pos.sell"), false);
});

test("branch restriction applies only when a branch list is set", () => {
  assert.equal(canUseBranch(ctx("MANAGER", null), "any"), true);
  assert.equal(canUseBranch(ctx("MANAGER", ["a"]), "a"), true);
  assert.equal(canUseBranch(ctx("MANAGER", ["a"]), "b"), false);
});
