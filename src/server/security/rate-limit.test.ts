import { test } from "node:test";
import assert from "node:assert/strict";
import { rateLimit, resetRateLimits } from "./rate-limit";

test("blocks after the limit and recovers after the window", () => {
  resetRateLimits();
  const opts = { limit: 3, windowMs: 1000 };
  assert.equal(rateLimit("k", opts, 0).ok, true);
  assert.equal(rateLimit("k", opts, 10).ok, true);
  assert.equal(rateLimit("k", opts, 20).ok, true);
  const blocked = rateLimit("k", opts, 30);
  assert.equal(blocked.ok, false);
  assert.ok(blocked.retryAfterSec >= 1);
  assert.equal(rateLimit("other", opts, 30).ok, true);
  assert.equal(rateLimit("k", opts, 1500).ok, true);
});
