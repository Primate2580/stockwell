import { z } from "zod";
import { toMinor } from "@/lib/money";

/* ───────────── stock state ───────────── */

export type StockState = "in" | "low" | "out";

/** Out = nothing on hand. Low = some stock, but below the minimum. Otherwise in stock. */
export function stockState(quantity: number, minStock: number): StockState {
  if (quantity <= 0) return "out";
  if (minStock > 0 && quantity < minStock) return "low";
  return "in";
}

/** True when a stock change takes a product from at-or-above its minimum to below it (or to zero), so an alert is raised once, not on every sale. */
export function crossedBelowMinimum(before: number, after: number, minStock: number): boolean {
  if (minStock <= 0 || after >= before) return false;
  return before >= minStock && after < minStock;
}

/** Profit margin as a percentage of the selling price; null when there is no price. Inputs in minor units. */
export function marginPct(cost: number, sell: number): number | null {
  return sell > 0 ? ((sell - cost) / sell) * 100 : null;
}

/* ───────────── list query (URL search params) ───────────── */

export const PAGE_SIZE = 10;

export const inventoryQuerySchema = z.object({
  tab: z.enum(["catalog", "history", "transfers"]).catch("catalog"),
  q: z.string().trim().max(80).catch(""),
  category: z.string().trim().max(40).catch(""),
  stock: z.enum(["all", "in", "low", "out", "attention"]).catch("all"),
  sort: z.enum(["default", "name", "stock_asc", "stock_desc", "price_asc", "price_desc", "margin_desc"]).catch("default"),
  page: z.coerce.number().int().min(1).max(100000).catch(1),
  branch: z.string().trim().max(40).catch(""),
  move: z.enum(["all", "in", "out"]).catch("all"),
});
export type InventoryQuery = z.infer<typeof inventoryQuerySchema>;

export function parseInventoryQuery(params: Record<string, string | string[] | undefined>): InventoryQuery {
  const flat = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  return inventoryQuerySchema.parse(flat);
}

/** Escapes % and _ so user text is matched literally inside ILIKE. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/* ───────────── CSV export ───────────── */

export function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? "" : String(value);
  // Spreadsheet formula injection: a cell starting with = + - @ would run as a formula in Excel.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: unknown[][]): string {
  return rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/* ───────────── CSV import ───────────── */

export type ImportRow = {
  name: string; sku: string; barcode: string | null; category: string | null; description: string | null;
  costPrice: string; sellingPrice: string; minStock: number; stock: number;
};
export type ImportIssue = { row: number; message: string };

const COLUMNS: Record<string, string[]> = {
  name: ["name", "product", "product name", "title"],
  sku: ["sku", "code", "item code"],
  barcode: ["barcode", "ean", "upc"],
  category: ["category"],
  description: ["description", "details"],
  cost: ["cost", "cost price", "purchase price"],
  price: ["price", "selling price", "unit price", "sell"],
  minStock: ["min stock", "min_stock", "minimum stock", "min", "reorder level"],
  stock: ["stock", "quantity", "qty", "opening stock"],
};

const cleanMoney = (v: string) => v.replace(/[^\d.]/g, "");
const money = z.string().regex(/^\d{1,12}(\.\d{1,2})?$/);

/** Validates parsed CSV cells (first row = header). Never throws; bad rows are reported by row number. */
export function readImportTable(table: string[][], maxRows = 500): { rows: ImportRow[]; issues: ImportIssue[]; fatal?: string } {
  if (table.length < 2) return { rows: [], issues: [], fatal: "The file needs a header row and at least one product." };
  if (table.length - 1 > maxRows) return { rows: [], issues: [], fatal: `Import up to ${maxRows} products at a time.` };
  const header = table[0]!.map((h) => h.trim().toLowerCase());
  const idx = Object.fromEntries(Object.entries(COLUMNS).map(([key, names]) => [key, header.findIndex((h) => names.includes(h))])) as Record<string, number>;
  const missing = (["name", "sku", "price"] as const).filter((k) => idx[k]! < 0);
  if (missing.length) return { rows: [], issues: [], fatal: `Missing required column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}.` };

  const rows: ImportRow[] = [];
  const issues: ImportIssue[] = [];
  const seen = new Set<string>();
  table.slice(1).forEach((cells, i) => {
    const rowNo = i + 2; // position in the file, counting the header and ignoring blank lines
    const get = (k: string) => (idx[k]! >= 0 ? (cells[idx[k]!] ?? "").trim() : "");
    const name = get("name"), sku = get("sku");
    if (!name && !sku) return; // blank line
    const problems: string[] = [];
    if (!name) problems.push("name is empty");
    if (!sku) problems.push("SKU is empty");
    else if (!/^[A-Za-z0-9._-]{1,40}$/.test(sku)) problems.push("SKU may only contain letters, numbers, - . _");
    else if (seen.has(sku.toLowerCase())) problems.push("SKU appears twice in this file");
    const price = cleanMoney(get("price"));
    const cost = cleanMoney(get("cost")) || "0";
    if (!money.safeParse(price).success || Number(price) <= 0) problems.push("price is not a valid amount");
    if (!money.safeParse(cost).success) problems.push("cost is not a valid amount");
    const stockRaw = get("stock").replace(/[^\d]/g, "");
    const minRaw = get("minStock").replace(/[^\d]/g, "");
    if (stockRaw.length > 7 || minRaw.length > 7) problems.push("stock numbers are too large");
    if (problems.length) { issues.push({ row: rowNo, message: problems.join("; ") }); return; }
    seen.add(sku.toLowerCase());
    rows.push({
      name: name.slice(0, 120), sku, barcode: get("barcode") || null, category: get("category").slice(0, 60) || null,
      description: get("description").slice(0, 500) || null, costPrice: cost, sellingPrice: price,
      minStock: Number(minRaw || 0), stock: Number(stockRaw || 0),
    });
  });
  return { rows, issues };
}

export const moneyToMinor = (v: string) => toMinor(v);
