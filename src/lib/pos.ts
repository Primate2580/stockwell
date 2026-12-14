import { calcTotals, type DiscountInput, type Minor, type Totals } from "@/lib/money";

/** Everything the terminal needs to show and sell one SKU. Prices are integer minor units. */
export type PosProduct = {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  price: Minor;
  imageUrl: string | null;
  taxable: boolean;
  trackStock: boolean;
  /** On hand at the selling branch when the screen loaded. */
  qty: number;
  categoryId: string | null;
  categoryName: string | null;
};

export type CartEntry = { variantId: string; quantity: number };

/** How many of a product can still be sold. Untracked products are unlimited. */
export const availableOf = (p: PosProduct): number => (p.trackStock ? Math.max(0, p.qty) : Number.POSITIVE_INFINITY);

export type AddResult = { lines: CartEntry[]; blocked: boolean };

/** Adds one unit (or merges into the existing line). Never goes above what is in stock. */
export function addToCart(lines: CartEntry[], product: PosProduct, by = 1): AddResult {
  const existing = lines.find((l) => l.variantId === product.id);
  const next = (existing?.quantity ?? 0) + by;
  if (next > availableOf(product)) return { lines, blocked: true };
  return {
    lines: existing ? lines.map((l) => (l.variantId === product.id ? { ...l, quantity: next } : l)) : [...lines, { variantId: product.id, quantity: next }],
    blocked: false,
  };
}

/** Sets a quantity; zero or less removes the line; more than available is clamped. */
export function setQuantity(lines: CartEntry[], product: PosProduct, quantity: number): CartEntry[] {
  if (!Number.isFinite(quantity) || quantity <= 0) return lines.filter((l) => l.variantId !== product.id);
  const q = Math.min(Math.floor(quantity), availableOf(product));
  if (q <= 0) return lines.filter((l) => l.variantId !== product.id);
  return lines.map((l) => (l.variantId === product.id ? { ...l, quantity: q } : l));
}

export type DiscountState = { type: "NONE" } | { type: "PERCENT"; value: number } | { type: "FIXED"; value: Minor };
export type TaxSettings = { name: string; rate: number; inclusive: boolean };

export function cartTotals(lines: CartEntry[], products: ReadonlyMap<string, PosProduct>, discount: DiscountState, tax: TaxSettings): Totals {
  const priced = lines.flatMap((l) => {
    const p = products.get(l.variantId);
    return p ? [{ unitPrice: p.price, quantity: l.quantity, taxable: p.taxable }] : [];
  });
  const input: DiscountInput = discount.type === "NONE" ? { type: "NONE" } : discount;
  return calcTotals({ lines: priced, discount: input, taxRate: tax.rate, taxInclusive: tax.inclusive });
}

/** Quick "amount received" buttons: the exact amount, then the next round figures above it. */
export function suggestCash(total: Minor): Minor[] {
  const out = new Set<Minor>([total]);
  for (const step of [50_000, 100_000, 500_000, 1_000_000]) {
    const up = Math.ceil(total / step) * step;
    if (up > total) out.add(up);
    if (out.size >= 4) break;
  }
  return [...out].sort((a, b) => a - b).slice(0, 4);
}

export type SplitRow = { method: "CASH" | "TRANSFER" | "CARD" | "OTHER"; amount: Minor };

/** What is still unpaid in a split payment (negative = overpaid). */
export const splitRemaining = (total: Minor, rows: SplitRow[]): Minor => total - rows.reduce((s, r) => s + r.amount, 0);

/**
 * Money to give back for `nowQty` more units of an order line, so partial refunds add up exactly:
 * the refund for units A..B is the rounded cumulative share minus what was already refunded.
 */
export function refundLineAmount(lineTotal: Minor, quantity: number, alreadyRefundedQty: number, nowQty: number): Minor {
  if (quantity <= 0 || nowQty <= 0) return 0;
  const share = (q: number) => Math.round((lineTotal * q) / quantity);
  return share(alreadyRefundedQty + nowQty) - share(alreadyRefundedQty);
}

/** Splits a discount and tax across lines so the line totals add up to the order total (last line takes the rounding). */
export function allocateAcrossLines(lines: { gross: Minor }[], discountAmount: Minor, taxAmount: Minor): { discount: Minor; tax: Minor; total: Minor }[] {
  const subtotal = lines.reduce((s, l) => s + l.gross, 0);
  const netTotal = subtotal - discountAmount;
  let discLeft = discountAmount;
  let taxLeft = taxAmount;
  return lines.map((l, i) => {
    const last = i === lines.length - 1;
    const discount = last ? discLeft : subtotal === 0 ? 0 : Math.round((discountAmount * l.gross) / subtotal);
    const net = l.gross - discount;
    const tax = last ? taxLeft : netTotal === 0 ? 0 : Math.round((taxAmount * net) / netTotal);
    discLeft -= discount;
    taxLeft -= tax;
    return { discount, tax, total: net + tax };
  });
}
