import { test } from "node:test";
import assert from "node:assert/strict";
import { crossedBelowMinimum, csvCell, escapeLike, marginPct, parseInventoryQuery, readImportTable, stockState, toCsv } from "./inventory";
import { parseCsv } from "./csv";

test("stock states", () => {
  assert.equal(stockState(0, 10), "out");
  assert.equal(stockState(6, 15), "low");
  assert.equal(stockState(48, 12), "in");
  assert.equal(stockState(3, 0), "in"); // no minimum set
});

test("margin", () => {
  assert.equal(marginPct(1_710_000, 2_850_000)?.toFixed(1), "40.0");
  assert.equal(marginPct(100, 0), null);
});

test("query parsing falls back safely", () => {
  const q = parseInventoryQuery({ tab: "nonsense", page: "-4", stock: "low", q: "  shirt ", sort: ["name"] });
  assert.equal(q.tab, "catalog");
  assert.equal(q.page, 1);
  assert.equal(q.stock, "low");
  assert.equal(q.q, "shirt");
  assert.equal(q.sort, "name");
  assert.equal(parseInventoryQuery({}).page, 1);
});

test("escapeLike", () => assert.equal(escapeLike("50%_off\\"), "50\\%\\_off\\\\"));

test("csv cells are quoted and neutralise formulas", () => {
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
  assert.equal(csvCell("=SUM(A1)"), "'=SUM(A1)");
  assert.equal(csvCell(null), "");
  assert.equal(toCsv([["a", 1], ["b", 2]]), "a,1\r\nb,2\r\n");
});

test("import validation reports rows and keeps good ones", () => {
  const table = parseCsv("Name,SKU,Price,Cost,Stock,Min Stock,Category\nShirt,KRA-1,\"₦28,500\",17100,45,15,Apparel\n,,,,,,\nBad,KRA 2,100,,,,\nDup,kra-1,100,,,,\nFree,KRA-3,0,,,,\n");
  const r = readImportTable(table);
  assert.equal(r.fatal, undefined);
  assert.equal(r.rows.length, 1);
  assert.deepEqual(r.rows[0], { name: "Shirt", sku: "KRA-1", barcode: null, category: "Apparel", description: null, costPrice: "17100", sellingPrice: "28500", minStock: 15, stock: 45 });
  assert.deepEqual(r.issues.map((i) => i.row), [3, 4, 5]);
  assert.match(readImportTable(parseCsv("name,sku\nA,B\n")).fatal ?? "", /price/);
  assert.match(readImportTable([["name"]]).fatal ?? "", /header/);
});

test("low-stock alert fires once, when the minimum is crossed", () => {
  assert.equal(crossedBelowMinimum(16, 14, 15), true);
  assert.equal(crossedBelowMinimum(15, 14, 15), true);
  assert.equal(crossedBelowMinimum(14, 13, 15), false); // already below, no repeat alert
  assert.equal(crossedBelowMinimum(20, 18, 15), false);
  assert.equal(crossedBelowMinimum(3, 0, 5), false); // was already low
  assert.equal(crossedBelowMinimum(5, 0, 5), true);
  assert.equal(crossedBelowMinimum(10, 5, 0), false); // no minimum set
  assert.equal(crossedBelowMinimum(5, 8, 10), false); // stock went up
});
