import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCsv, parseProductCsv } from "./csv";

test("parseCsv handles quotes, commas and CRLF", () => {
  assert.deepEqual(parseCsv('a,b\r\n"x, y","say ""hi"""\r\n'), [["a", "b"], ["x, y", 'say "hi"']]);
});

test("parseProductCsv maps aliases and cleans numbers", () => {
  const { rows, error } = parseProductCsv("Product Name,SKU,Unit Price,Qty\nLinen Shirt,KRA-1,\"₦28,500\",45\n,,,\n");
  assert.equal(error, undefined);
  assert.deepEqual(rows, [{ name: "Linen Shirt", sku: "KRA-1", price: "28500", stock: "45" }]);
});

test("parseProductCsv reports missing columns", () => {
  const { error } = parseProductCsv("name,sku\nA,B\n");
  assert.match(error ?? "", /price/);
});
