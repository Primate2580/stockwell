/**
 * Money helpers shared by the browser (cart) and the server (authoritative totals).
 *
 * All arithmetic is done in integer minor units (kobo/cents) so floating point never
 * touches a price. The database stores Decimal(14,2); convert with toMinor/fromMinor.
 */

export type Minor = number;

export type DiscountInput =
  | { type: "NONE" }
  | { type: "PERCENT"; value: number } // e.g. 5 for 5%
  | { type: "FIXED"; value: Minor };

export type CartLine = { unitPrice: Minor; quantity: number; taxable: boolean };

export type TotalsInput = {
  lines: CartLine[];
  discount: DiscountInput;
  /** Tax rate in percent, e.g. 7.5 */
  taxRate: number;
  /** When true, listed prices already include tax. */
  taxInclusive: boolean;
  /** Tax is rounded to this many minor units. 100 = nearest whole naira. */
  roundTaxTo?: Minor;
};

export type Totals = {
  subtotal: Minor;
  discountAmount: Minor;
  taxAmount: Minor;
  total: Minor;
};

/** "28500.50" | 28500.5 -> 2850050 */
export function toMinor(value: string | number): Minor {
  if (typeof value === "number") return Math.round(value * 100);
  const m = /^(-?)(\d+)(?:\.(\d{0,}))?$/.exec(value.trim());
  if (!m) throw new Error(`Invalid money value: ${value}`);
  const [, sign, whole, frac = ""] = m;
  const kobo = Math.round(Number(`0.${frac || "0"}`) * 100);
  const minor = Number(whole) * 100 + kobo;
  return sign ? -minor : minor;
}

/** 2850050 -> "28500.50" (the form Prisma Decimal accepts) */
export function fromMinor(minor: Minor): string {
  const sign = minor < 0 ? "-" : "";
  const abs = Math.abs(minor);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

const roundHalfUp = (n: number) => Math.floor(n + 0.5);
const roundToUnit = (n: number, unit: number) => roundHalfUp(n / unit) * unit;

export function calcTotals(input: TotalsInput): Totals {
  const { lines, discount, taxRate, taxInclusive, roundTaxTo = 100 } = input;

  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const taxableSubtotal = lines.filter((l) => l.taxable).reduce((s, l) => s + l.unitPrice * l.quantity, 0);

  let discountAmount = 0;
  if (discount.type === "PERCENT") discountAmount = roundHalfUp((subtotal * Math.round(discount.value * 100)) / 10000);
  if (discount.type === "FIXED") discountAmount = discount.value;
  discountAmount = Math.min(Math.max(discountAmount, 0), subtotal);

  // The discount is shared across lines in proportion to their value, so only the taxable
  // share of it reduces the tax base.
  const taxableDiscount = subtotal === 0 ? 0 : (discountAmount * taxableSubtotal) / subtotal;
  const taxBase = taxableSubtotal - taxableDiscount;
  const rateBp = Math.round(taxRate * 100); // 7.5% -> 750

  let taxAmount: number;
  let total: number;
  if (taxInclusive) {
    taxAmount = roundToUnit(taxBase - (taxBase * 10000) / (10000 + rateBp), roundTaxTo);
    total = subtotal - discountAmount;
  } else {
    taxAmount = roundToUnit((taxBase * rateBp) / 10000, roundTaxTo);
    total = subtotal - discountAmount + taxAmount;
  }
  return { subtotal, discountAmount, taxAmount, total };
}

export type FormatMoneyOptions = {
  currency?: string;
  locale?: string;
  /** Force a number of decimals. Default: none for whole amounts, two otherwise. */
  fractionDigits?: number;
};

export function formatMoney(value: Minor | string, opts: FormatMoneyOptions = {}): string {
  const { currency = "NGN", locale = "en-NG", fractionDigits } = opts;
  const minor = typeof value === "string" ? toMinor(value) : value;
  const digits = fractionDigits ?? (minor % 100 === 0 ? 0 : 2);
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(minor / 100);
}

/** Compact form used in chart axes and cards, e.g. ₦48.92M */
export function formatMoneyCompact(minor: Minor, currency = "NGN", locale = "en-NG"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(minor / 100);
}
