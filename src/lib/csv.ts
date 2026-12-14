/** Minimal RFC-4180 style CSV parser (quotes, escaped quotes, CRLF). No dependencies. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += ch;
      continue;
    }
    if (ch === '"') inQuotes = true;
    else if (ch === ",") { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}

export type StarterProductRow = { name: string; sku: string; price: string; stock: string };

const HEADER_ALIASES: Record<keyof StarterProductRow, string[]> = {
  name: ["name", "product", "product name", "title"],
  sku: ["sku", "code", "item code"],
  price: ["price", "unit price", "selling price"],
  stock: ["stock", "quantity", "qty", "opening stock"],
};

/**
 * Reads a product CSV into quick-add rows. Needs a header row with name, sku, price and stock
 * (common aliases accepted). Price may contain thousands separators or a currency symbol.
 */
export function parseProductCsv(text: string): { rows: StarterProductRow[]; error?: string } {
  const table = parseCsv(text);
  if (table.length < 2) return { rows: [], error: "The file needs a header row and at least one product." };
  const header = table[0]!.map((h) => h.trim().toLowerCase());
  const index = {} as Record<keyof StarterProductRow, number>;
  for (const key of Object.keys(HEADER_ALIASES) as (keyof StarterProductRow)[]) {
    index[key] = header.findIndex((h) => HEADER_ALIASES[key].includes(h));
  }
  const missing = (Object.keys(index) as (keyof StarterProductRow)[]).filter((k) => index[k] < 0);
  if (missing.length) return { rows: [], error: `Missing column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}.` };

  const rows = table.slice(1).map((cells) => ({
    name: (cells[index.name] ?? "").trim(),
    sku: (cells[index.sku] ?? "").trim(),
    price: (cells[index.price] ?? "").replace(/[^\d.]/g, ""),
    stock: (cells[index.stock] ?? "").replace(/[^\d]/g, ""),
  }));
  return { rows: rows.filter((r) => r.name || r.sku) };
}
