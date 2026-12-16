import "server-only";
import { isUniqueViolation } from "@/lib/db-errors";
import { unexpectedMessage } from "@/lib/describe-error";
import { PAGE_SIZE } from "@/lib/inventory";
import { toMinor, formatMoney, type DiscountInput, type Minor } from "@/lib/money";
import type { PosProduct } from "@/lib/pos";
import type { OrderStatus } from "@/generated/prisma/enums";
import { getEmailProvider, getPaymentProvider } from "@/server/adapters";
import type { ChargeResult } from "@/server/adapters/types";
import { AccessError, assertBranch, assertCan, can, type TenantContext } from "@/server/auth/permissions";
import { dashboardRepository } from "@/server/repositories/dashboard";
import { InventoryError } from "@/server/repositories/inventory";
import * as repo from "@/server/repositories/pos";
import { emailReceiptSchema, newCustomerSchema, refundSchema, saleSchema, type HistoryQuery } from "@/server/validation/pos";
import { zodFieldErrors } from "@/server/validation/errors";
import { fail, type ActionResult } from "./result";

const minor = (v: unknown): Minor => toMinor(String(v ?? "0"));
const CASHIER_MAX_DISCOUNT_PCT = 10;
const methodLabel = { CASH: "Cash", TRANSFER: "Bank transfer", CARD: "Card", OTHER: "Other" } as const;

async function run<T extends object>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof AccessError) return fail("You do not have permission to do that.");
    if (e instanceof InventoryError) return fail(e.message);
    if (isUniqueViolation(e)) return fail("That was already recorded. Refresh and check before trying again.");
    console.error("pos action failed", e);
    return fail(unexpectedMessage(e));
  }
}

/* ───────────── terminal ───────────── */

export type PosTerminalData = {
  currency: string;
  timeZone: string;
  cashierName: string;
  branch: { id: string; name: string };
  branches: { id: string; name: string }[];
  products: PosProduct[];
  categories: { id: string; name: string }[];
  tax: { name: string; rate: number; inclusive: boolean };
  /** True while payments are simulated, so the screen can say so and offer the test decline. */
  simulatedPayments: boolean;
  canRefund: boolean;
  canSearchCustomers: boolean;
  canAddCustomers: boolean;
  maxCashierDiscountPct: number | null;
};

export async function getTerminal(ctx: TenantContext, userName: string, requestedBranch: string): Promise<PosTerminalData | null> {
  assertCan(ctx, "pos.sell");
  const branches = await dashboardRepository.branches(ctx.businessId, ctx.branchIds);
  const branch = branches.find((b) => b.id === requestedBranch) ?? branches[0];
  if (!branch) return null;
  const [rows, biz] = await Promise.all([repo.posCatalog(ctx.businessId, branch.id), repo.businessForSale(ctx.businessId)]);
  if (!biz) return null;

  const categories = new Map<string, string>();
  const products: PosProduct[] = rows.map((r) => {
    if (r.categoryId && r.categoryName) categories.set(r.categoryId, r.categoryName);
    return {
      id: r.id, name: r.variantName !== "Default" ? `${r.productName} \u2014 ${r.variantName}` : r.productName, sku: r.sku, barcode: r.barcode,
      price: minor(r.sellingPrice), imageUrl: r.imageUrl, taxable: r.taxable, trackStock: r.trackStock, qty: r.qty, categoryId: r.categoryId, categoryName: r.categoryName,
    };
  });
  return {
    currency: biz.currency, timeZone: biz.timezone, cashierName: userName, branch, branches, products,
    categories: [...categories].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name)),
    tax: { name: biz.taxName, rate: Number(biz.taxRate), inclusive: biz.taxInclusive },
    simulatedPayments: getPaymentProvider().key === "simulated",
    canRefund: can(ctx, "pos.refund"),
    canSearchCustomers: can(ctx, "customers.view"),
    canAddCustomers: can(ctx, "customers.manage"),
    maxCashierDiscountPct: ctx.role === "CASHIER" ? CASHIER_MAX_DISCOUNT_PCT : null,
  };
}

/* ───────────── customers ───────────── */

export type CustomerHit = { id: string; name: string; phone: string | null; city: string | null };

export async function findCustomers(ctx: TenantContext, q: string): Promise<CustomerHit[]> {
  assertCan(ctx, "customers.view");
  const text = q.trim();
  if (text.length < 2 || text.length > 60) return [];
  return repo.searchCustomers(ctx.businessId, text);
}

export async function addCustomer(ctx: TenantContext, input: unknown): Promise<ActionResult<{ customer: CustomerHit }>> {
  return run<{ customer: CustomerHit }>(async () => {
    assertCan(ctx, "customers.manage");
    const parsed = newCustomerSchema.safeParse(input);
    if (!parsed.success) return fail("Please check the highlighted fields.", { fieldErrors: zodFieldErrors(parsed.error) });
    return { ok: true as const, customer: await repo.createCustomer(ctx.businessId, parsed.data) };
  });
}

/* ───────────── receipt ───────────── */

export type ReceiptData = {
  orderId: string;
  receiptNumber: string;
  status: OrderStatus;
  businessName: string;
  branchName: string;
  branchCity: string | null;
  at: string;
  cashier: string;
  customer: string | null;
  currency: string;
  timeZone: string;
  lines: { name: string; sku: string; quantity: number; unitPrice: Minor; lineTotal: Minor }[];
  subtotal: Minor;
  discount: Minor;
  taxName: string;
  taxRate: number;
  tax: Minor;
  total: Minor;
  payments: { method: string; amount: Minor; detail: string | null; status: string }[];
  received: Minor;
  change: Minor;
  footer: string | null;
  simulated: boolean;
};

async function buildReceipt(ctx: TenantContext, orderId: string) {
  const order = await repo.getOrderDetail(ctx.businessId, orderId);
  if (!order) throw new InventoryError("That sale was not found.");
  assertBranch(ctx, order.branchId);
  const [biz, cashier] = await Promise.all([repo.businessForSale(ctx.businessId), repo.userName(order.cashierId)]);
  if (!biz) throw new InventoryError("Business not found.");

  const total = minor(order.total);
  const change = minor(order.changeDue);
  const receipt: ReceiptData = {
    orderId: order.id, receiptNumber: order.receiptNumber, status: order.status, businessName: biz.brandName ?? biz.name,
    branchName: order.branch.name, branchCity: order.branch.city, at: (order.completedAt ?? order.createdAt).toISOString(), cashier,
    customer: order.customer?.name ?? null, currency: biz.currency, timeZone: biz.timezone,
    lines: order.items.map((i) => ({ name: i.variantName !== "Default" ? `${i.productName} \u2014 ${i.variantName}` : i.productName, sku: i.sku, quantity: i.quantity, unitPrice: minor(i.unitPrice), lineTotal: minor(i.lineTotal) })),
    subtotal: minor(order.subtotal), discount: minor(order.discountAmount), taxName: biz.taxName, taxRate: Number(order.taxRate), tax: minor(order.taxAmount), total,
    payments: order.payments.map((p) => ({
      method: methodLabel[p.method], amount: minor(p.amount), status: p.status,
      detail: p.method === "CARD" ? [p.cardBrand, p.cardLast4 ? `\u2022\u2022\u2022\u2022 ${p.cardLast4}` : null].filter(Boolean).join(" ") || null : null,
    })),
    received: total + change, change, footer: biz.receiptFooter, simulated: order.payments.some((p) => p.isSimulated),
  };
  return { order, receipt };
}

/* ───────────── charge ───────────── */

/** `receipt` is null only if the sale was saved but the receipt could not be built; the sale itself is complete. */
export type SaleResult = { receipt: ReceiptData | null; receiptNumber: string };

export async function chargeSale(ctx: TenantContext, input: unknown): Promise<ActionResult<SaleResult>> {
  return run<SaleResult>(async () => {
    assertCan(ctx, "pos.sell");
    const parsed = saleSchema.safeParse(input);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the sale.", { fieldErrors: zodFieldErrors(parsed.error) });
    const sale = parsed.data;
    assertBranch(ctx, sale.branchId);

    const discount: DiscountInput = sale.discount.type === "NONE" ? { type: "NONE" } : sale.discount.type === "PERCENT" ? { type: "PERCENT", value: sale.discount.value } : { type: "FIXED", value: toMinor(sale.discount.value) };
    const payments = sale.payments.map((p) => ({ ...p, amountMinor: toMinor(p.amount) }));
    let changeDue = 0;

    const pending = await repo.createPendingSale({
      businessId: ctx.businessId, branchId: sale.branchId, cashierId: ctx.userId, customerId: sale.customerId || null,
      lines: sale.lines, discount, paymentCount: payments.length,
      validate: (totals) => {
        if (ctx.role === "CASHIER" && totals.discountAmount > Math.round((totals.subtotal * CASHIER_MAX_DISCOUNT_PCT) / 100) + 1) {
          throw new InventoryError(`Cashiers can give discounts of up to ${CASHIER_MAX_DISCOUNT_PCT}%. Ask a manager to approve more.`);
        }
        const paid = payments.reduce((s, p) => s + p.amountMinor, 0);
        if (payments.some((p) => p.amountMinor <= 0)) throw new InventoryError("Every payment needs an amount above zero.");
        if (paid !== totals.total) throw new InventoryError("The total changed since the items were added (price or tax). Review the cart and try again.");
        if (sale.cashTendered !== undefined) {
          const tendered = toMinor(sale.cashTendered);
          if (payments.length !== 1 || payments[0]!.method !== "CASH") throw new InventoryError("Change is only given on a single cash payment.");
          if (tendered < totals.total) throw new InventoryError("The cash received is less than the total.");
          changeDue = tendered - totals.total;
        }
      },
    });

    // Phase 2: take the payment(s) through the provider. Simulated in development: nothing is really charged.
    const provider = getPaymentProvider();
    const attempts: repo.AttemptedPayment[] = [];
    let failure: string | null = null;
    for (const [i, p] of payments.entries()) {
      let result: ChargeResult;
      try {
        result = await provider.charge({ businessId: ctx.businessId, reference: pending.paymentRefs[i]!, method: p.method, amount: p.amountMinor, currency: pending.currency, ...(provider.key === "simulated" && p.method === "CARD" && p.cardLast4 === "0002" ? { simulate: "decline" as const } : {}) });
      } catch (e) {
        console.error("payment provider error", e);
        result = { status: "FAILED", provider: provider.key, providerRef: null, isSimulated: provider.key === "simulated", failureReason: "The payment service could not be reached" };
      }
      attempts.push({ reference: pending.paymentRefs[i]!, method: p.method, amount: p.amountMinor, result, cardBrand: p.cardBrand, cardLast4: p.cardLast4 });
      if (result.status !== "SETTLED") { failure = result.failureReason ?? "The payment was not confirmed"; break; }
    }

    if (failure) {
      await repo.cancelSale({ businessId: ctx.businessId, orderId: pending.orderId, cashierId: ctx.userId, attempts, reason: failure });
      return fail(`Payment failed: ${failure}. The sale was cancelled and the stock was put back.`);
    }

    try {
      await repo.finalizeSale({ businessId: ctx.businessId, orderId: pending.orderId, cashierId: ctx.userId, total: pending.totals.total, changeDue, payments: attempts });
    } catch (e) {
      // Do not leave a half-finished sale holding stock: cancel it so the stock goes back, then report the problem.
      console.error("finalizeSale failed", e);
      await repo.cancelSale({ businessId: ctx.businessId, orderId: pending.orderId, cashierId: ctx.userId, attempts, reason: "The payment could not be recorded" }).catch((err) => console.error("cancelSale after finalize failure also failed", err));
      throw e;
    }
    // The sale is final from here on. A problem building the receipt must never look like a failed sale.
    try {
      const { receipt } = await buildReceipt(ctx, pending.orderId);
      return { ok: true as const, receipt, receiptNumber: pending.receiptNumber };
    } catch (e) {
      console.error("buildReceipt failed after a completed sale", e);
      return { ok: true as const, receipt: null, receiptNumber: pending.receiptNumber };
    }
  });
}

/* ───────────── history, receipt, refund ───────────── */

export type HistoryRow = { id: string; receiptNumber: string; status: OrderStatus; total: Minor; at: string; customer: string; items: number; branch: string };

export async function getHistory(ctx: TenantContext, branchId: string, query: HistoryQuery): Promise<{ rows: HistoryRow[]; total: number }> {
  assertCan(ctx, "orders.view");
  const branchIds = branchId && (!ctx.branchIds || ctx.branchIds.includes(branchId)) ? [branchId] : ctx.branchIds;
  const { rows, total } = await repo.listOrders({ businessId: ctx.businessId, branchIds, q: query.q, status: query.status, page: query.page });
  return { rows: rows.map((r) => ({ id: r.id, receiptNumber: r.receiptNumber, status: r.status, total: minor(r.total), at: r.createdAt.toISOString(), customer: r.customer, items: r.items, branch: r.branch })), total };
}

export type OrderView = {
  receipt: ReceiptData;
  items: { id: string; name: string; quantity: number; refunded: number; unitPrice: Minor; lineTotal: Minor }[];
  refunds: { reference: string; amount: Minor; reason: string | null; at: string }[];
  canRefund: boolean;
  customerEmail: string | null;
};

export async function getOrderView(ctx: TenantContext, orderId: string): Promise<ActionResult<{ view: OrderView }>> {
  return run<{ view: OrderView }>(async () => {
    if (!can(ctx, "orders.view") && !can(ctx, "pos.sell")) throw new AccessError("orders.view");
    const { order, receipt } = await buildReceipt(ctx, orderId);
    const refunded = new Map<string, number>();
    for (const r of order.refunds) for (const i of r.items) refunded.set(i.orderItemId, (refunded.get(i.orderItemId) ?? 0) + i.quantity);
    const refundable = order.items.some((i) => (refunded.get(i.id) ?? 0) < i.quantity);
    return {
      ok: true as const,
      view: {
        receipt,
        items: order.items.map((i) => ({ id: i.id, name: i.variantName !== "Default" ? `${i.productName} \u2014 ${i.variantName}` : i.productName, quantity: i.quantity, refunded: refunded.get(i.id) ?? 0, unitPrice: minor(i.unitPrice), lineTotal: minor(i.lineTotal) })),
        refunds: order.refunds.map((r) => ({ reference: r.reference, amount: minor(r.amount), reason: r.reason, at: r.createdAt.toISOString() })),
        canRefund: can(ctx, "pos.refund") && (order.status === "COMPLETED" || order.status === "PARTIALLY_REFUNDED") && refundable,
        customerEmail: order.customer?.email ?? null,
      },
    };
  });
}

export async function refundSale(ctx: TenantContext, input: unknown): Promise<ActionResult<{ reference: string; amount: Minor; full: boolean }>> {
  return run<{ reference: string; amount: Minor; full: boolean }>(async () => {
    assertCan(ctx, "pos.refund");
    const parsed = refundSchema.safeParse(input);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the refund.", { fieldErrors: zodFieldErrors(parsed.error) });
    const r = await repo.createRefund({ businessId: ctx.businessId, userId: ctx.userId, orderId: parsed.data.orderId, reason: parsed.data.reason, items: parsed.data.items, assertBranch: (b) => assertBranch(ctx, b) });
    return { ok: true as const, ...r };
  });
}

export async function emailReceipt(ctx: TenantContext, input: unknown): Promise<ActionResult<{ simulated: boolean }>> {
  return run<{ simulated: boolean }>(async () => {
    if (!can(ctx, "pos.sell") && !can(ctx, "orders.view")) throw new AccessError("pos.sell");
    const parsed = emailReceiptSchema.safeParse(input);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Enter a valid email address.");
    const { receipt: r } = await buildReceipt(ctx, parsed.data.orderId);
    const m = (v: Minor) => formatMoney(v, { currency: r.currency });
    const body = [
      `${r.businessName} \u2014 ${r.branchName}`, `Receipt ${r.receiptNumber}`, new Date(r.at).toUTCString(), "",
      ...r.lines.map((l) => `${l.quantity} x ${l.name}  ${m(l.lineTotal)}`), "",
      `Subtotal: ${m(r.subtotal)}`, ...(r.discount ? [`Discount: -${m(r.discount)}`] : []), `${r.taxName} (${r.taxRate}%): ${m(r.tax)}`, `Total: ${m(r.total)}`,
      ...r.payments.map((p) => `Paid by ${p.method}: ${m(p.amount)}`), ...(r.change ? [`Change: ${m(r.change)}`] : []),
      ...(r.footer ? ["", r.footer] : []),
    ].join("\n");
    const sent = await getEmailProvider().send({ businessId: ctx.businessId, to: parsed.data.to, kind: "RECEIPT", subject: `Your receipt ${r.receiptNumber} from ${r.businessName}`, body });
    return { ok: true as const, simulated: sent.isSimulated };
  });
}

export { PAGE_SIZE };
