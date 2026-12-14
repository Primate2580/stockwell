import { test } from "node:test";
import assert from "node:assert/strict";
import { RESERVED_SLUGS, branchCode, slugify } from "./slug";

test("slugify", () => {
  assert.equal(slugify("Kora Apparel Ltd."), "kora-apparel-ltd");
  assert.equal(slugify("  Café & Bar  "), "cafe-and-bar");
  assert.equal(slugify("!!!"), "business");
  assert.ok(slugify("x".repeat(200)).length <= 48);
});

test("branchCode", () => {
  assert.equal(branchCode("Lagos Main Showroom"), "LMS");
  assert.equal(branchCode("Warehouse"), "WAR");
  assert.equal(branchCode("###"), "HQ");
});

test("reserved slugs cover the auth routes", () => {
  for (const r of ["login", "sign-up", "onboarding", "dev"]) assert.ok(RESERVED_SLUGS.has(r));
});
