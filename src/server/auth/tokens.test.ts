import { test } from "node:test";
import assert from "node:assert/strict";
import { generateCode, generateToken, hashSessionToken, hashVerificationCode, safeEqual } from "./tokens";

const secret = "x".repeat(40);

test("codes are six digits", () => {
  for (let i = 0; i < 200; i++) assert.match(generateCode(), /^\d{6}$/);
});

test("tokens are unique and url-safe", () => {
  const a = generateToken();
  assert.notEqual(a, generateToken());
  assert.match(a, /^[A-Za-z0-9_-]{40,}$/);
});

test("hashes are deterministic, keyed and purpose/user bound", () => {
  assert.equal(hashSessionToken("t", secret), hashSessionToken("t", secret));
  assert.notEqual(hashSessionToken("t", secret), hashSessionToken("t", secret + "y"));
  const a = hashVerificationCode("123456", { userId: "u1", purpose: "EMAIL_VERIFY" }, secret);
  assert.notEqual(a, hashVerificationCode("123456", { userId: "u2", purpose: "EMAIL_VERIFY" }, secret));
  assert.notEqual(a, hashVerificationCode("123456", { userId: "u1", purpose: "PASSWORD_RESET" }, secret));
});

test("safeEqual", () => {
  assert.equal(safeEqual("abc", "abc"), true);
  assert.equal(safeEqual("abc", "abd"), false);
  assert.equal(safeEqual("abc", "abcd"), false);
});
