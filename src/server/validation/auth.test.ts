import { test } from "node:test";
import assert from "node:assert/strict";
import { signInSchema, signUpSchema, verifyEmailSchema } from "./auth";
import { branchSchema, businessProfileSchema, invitesSchema, productsSchema, splitCityState } from "./onboarding";
import { zodFieldErrors } from "./errors";

const good = { firstName: " Adaeze ", lastName: "Okafor", email: " Adaeze@KoraApparel.com ", phone: "+234 803 412 8890", password: "Stockwell#2026", acceptTerms: true };

test("sign-up normalises and validates", () => {
  const r = signUpSchema.safeParse(good);
  assert.ok(r.success);
  if (r.success) {
    assert.equal(r.data.email, "adaeze@koraapparel.com");
    assert.equal(r.data.firstName, "Adaeze");
    assert.equal(r.data.phone, "+2348034128890");
  }
});

test("sign-up rejects weak input", () => {
  const r = signUpSchema.safeParse({ ...good, password: "short", acceptTerms: false, email: "nope" });
  assert.ok(!r.success);
  if (!r.success) assert.deepEqual(Object.keys(zodFieldErrors(r.error)).sort(), ["acceptTerms", "email", "password"]);
});

test("sign-in defaults remember to true; verify code is 6 digits", () => {
  const r = signInSchema.parse({ email: "a@b.co", password: "x" });
  assert.equal(r.remember, true);
  assert.ok(!verifyEmailSchema.safeParse({ code: "12345" }).success);
  assert.ok(verifyEmailSchema.safeParse({ code: "004821" }).success);
});

test("business profile and branch", () => {
  assert.ok(businessProfileSchema.safeParse({ name: "Kora Apparel Ltd", registrationNumber: "", businessType: "RETAIL", country: "NG", currency: "NGN" }).success);
  assert.ok(!businessProfileSchema.safeParse({ name: "K", registrationNumber: "", businessType: "MARKETPLACE", country: "NG", currency: "NGN" }).success);
  assert.ok(!branchSchema.safeParse({ name: "", cityState: "" }).success);
  assert.deepEqual(splitCityState("Victoria Island, Lagos"), { city: "Victoria Island", state: "Lagos" });
  assert.deepEqual(splitCityState("Lagos"), { city: "Lagos", state: null });
});

test("invites allow blanks, reject duplicates", () => {
  assert.ok(invitesSchema.safeParse([{ email: "", role: "CASHIER" }, { email: "a@b.co", role: "MANAGER" }]).success);
  const dup = invitesSchema.safeParse([{ email: "a@b.co", role: "MANAGER" }, { email: "A@B.co", role: "CASHIER" }]);
  assert.ok(!dup.success);
  if (!dup.success) assert.ok("1.email" in zodFieldErrors(dup.error));
});

test("starter products: blank rows ignored, partial rows flagged, duplicate SKU caught", () => {
  assert.ok(productsSchema.safeParse([{ name: "", sku: "", price: "", stock: "" }]).success);
  const partial = productsSchema.safeParse([{ name: "Shirt", sku: "", price: "x", stock: "-1" }]);
  assert.ok(!partial.success);
  if (!partial.success) assert.deepEqual(Object.keys(zodFieldErrors(partial.error)).sort(), ["0.price", "0.sku", "0.stock"]);
  const dup = productsSchema.safeParse([
    { name: "A", sku: "KRA-1", price: "100", stock: "1" },
    { name: "B", sku: "kra-1", price: "100", stock: "" },
  ]);
  assert.ok(!dup.success);
});
