import { test } from "node:test";
import assert from "node:assert/strict";
import { contactRequestSchema } from "@/server/validation/contact";

const base = { fullName: "Amaka Okonkwo", email: "AMAKA@koraapparel.com ", businessInfo: "Kora Apparel · ₦20M – ₦50M / month", message: "" };

test("valid request passes and the email is normalised", () => {
  const r = contactRequestSchema.safeParse(base);
  assert.equal(r.success, true);
  if (r.success) assert.equal(r.data.email, "amaka@koraapparel.com");
});

test("missing name, bad email and empty business info are rejected", () => {
  const r = contactRequestSchema.safeParse({ ...base, fullName: "", email: "nope", businessInfo: "" });
  assert.equal(r.success, false);
  if (!r.success) assert.deepEqual(new Set(r.error.issues.map((i) => i.path[0])), new Set(["fullName", "email", "businessInfo"]));
});

test("a filled honeypot field is rejected by the schema", () => {
  const r = contactRequestSchema.safeParse({ ...base, website: "http://spam.example" });
  assert.equal(r.success, false);
});

test("overlong messages are rejected", () => {
  assert.equal(contactRequestSchema.safeParse({ ...base, message: "x".repeat(2001) }).success, false);
});
