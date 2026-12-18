import { test } from "node:test";
import assert from "node:assert/strict";
import { becameLow, newPaperSchema, paperMoveSchema } from "./press";

test("low stock alerts fire once, when the line is crossed", () => {
  assert.equal(becameLow(12, 10, 10), true);
  assert.equal(becameLow(10, 8, 10), false);
  assert.equal(becameLow(8, 40, 10), false);
});

test("paper input is bounded", () => {
  assert.ok(newPaperSchema.safeParse({ branchId: "b", gsm: "30", size: "A4", reams: "5", lowAt: "2" }).success);
  assert.ok(!newPaperSchema.safeParse({ branchId: "b", gsm: "5", size: "A4", reams: 1, lowAt: 1 }).success);
  assert.ok(!paperMoveSchema.safeParse({ paperId: "p", type: "USAGE", quantity: 0 }).success);
  assert.ok(paperMoveSchema.safeParse({ paperId: "p", type: "COUNT", quantity: 0 }).success);
});
