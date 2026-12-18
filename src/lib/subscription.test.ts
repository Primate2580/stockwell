import { test } from "node:test";
import assert from "node:assert/strict";
import { addMonths, subscriptionState } from "./subscription";

const now = new Date("2026-06-15T12:00:00Z");
const at = (iso: string) => new Date(iso);

test("subscription stays open through the grace period, then locks", () => {
  assert.equal(subscriptionState(at("2026-06-20T12:00:00Z"), null, now).locked, false);
  assert.equal(subscriptionState(at("2026-06-13T12:00:00Z"), null, now).locked, false);
  assert.equal(subscriptionState(at("2026-06-11T12:00:00Z"), null, now).reason, "expired");
  assert.equal(subscriptionState(at("2027-01-01T00:00:00Z"), now, now).reason, "suspended");
});

test("month addition clamps to the end of short months", () => {
  assert.equal(addMonths(at("2026-01-31T00:00:00Z"), 1).toISOString().slice(0, 10), "2026-02-28");
  assert.equal(addMonths(at("2026-03-15T00:00:00Z"), 12).toISOString().slice(0, 10), "2027-03-15");
});
