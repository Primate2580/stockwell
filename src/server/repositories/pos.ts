import "server-only";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import type { OrderStatus } from "@/generated/prisma/enums";
import { crossedBelowMinimum, escapeLike, PAGE_SIZE } from "@/lib/inventory";
import { allocateAcrossLines, refundLineAmount } from "@/lib/pos";
import { calcTotals, fromMinor, toMinor, type DiscountInput, type Minor, type Totals } from "@/lib/money";
import type { ChargeResult } from "@/server/adapters/types";
import { InventoryError, applyStockChange } from "./inventory";

type Dec = Prisma.Decimal | string | number;
const minor = (v: unknown): Minor => toMinor(String(v ?? "0"));

/* ───────────── terminal data ───────────── */

export type CatalogRow = {
  id: string; productName: string; variantName: string; sku: string; barcode: string | null; sellingPrice: Dec; imageUrl: string | null;
  taxable: boolean; trackStock: boolean; categoryId: string | null; categoryName: string | null; qty: number;
};

/** Everything sellable at one branch with its stock there. Capped so a huge catalogue cannot freeze the screen. */
export const posCatalog = (businessId: string, branchId: string) =>
  db.$queryRaw<CatalogRow[]>`
    SELECT pv.id, p.name AS "productName", pv.name AS "variantName", pv.sku, pv.barcode, pv."sellingPrice", p."imageUrl",
           p.taxable, p."trackStock", c.id AS "categoryId", c.name AS "categoryName", COALESCE(sl.quantity, 0)::int AS qty
    FROM product_variants pv
    JOIN products p ON p.id = pv."productId" AND p."businessId" = pv."businessId"
    LEFT JOIN categories c ON c.id = p."categoryId" AND c."businessId" = p."businessId"
    LEFT JOIN stock_levels sl ON sl."variantId" = pv.id AND sl."branchId" = ${branchId} AND sl."businessId" = pv."businessId"
    WHERE pv."businessId" = ${businessId} AND pv."isActive" AND p."isActive" AND p."archivedAt" IS NULL
    ORDER BY p.name ASC, pv.name ASC LIMIT 1500`;

export const businessForSale = (businessId: string) =>
  db.business.findUnique({
    where: { id: businessId },
    select: { name: true, brandName: true, currency: true, taxName: true, taxRate: true, taxInclusive: true, receiptFooter: true, timezone: true },
  });

export const branchInfo = (businessId: string, branchId: string) =>
  db.branch.findFirst({ where: { id: branchId, businessId, isActive: true }, select: { id: true, name: true, city: true } });

export const userName = async (id: string): Promise<string> => {
  const u = await db.user.findUnique({ where: { id }, select: { firstName: true, lastName: true } });
  return u ? `${u.firstName} ${u.lastName}`.trim() : "Staff";
};

/* ───────────── customers ───────────── */

export const searchCustomers = (businessId: string, q: string) => {
  const like = `%${escapeLike(q)}%`;
  return db.$queryRaw<{ id: string; name: string; phone: string | null; city: string | null }[]>`
    SELECT id, name, phone, city FROM customers
    WHERE "businessId" = ${businessId} AND (name ILIKE ${like} OR phone ILIKE ${like} OR email ILIKE ${like})
    ORDER BY name ASC LIMIT 8`;
};

export const createCustomer = (businessId: string, d: { name: string; phone: string; email: string }) =>
  db.customer.create({
    data: { businessId, name: d.name, phone: d.phone || null, email: d.email || null },
    select: { id: true, name: true, phone: true, city: true },
  });

/* ───────────── sale: phase 1, reserve ───────────── */

export type PendingSale = {
  orderId: string;
  receiptNumber: string;
  totals: Totals;
  paymentRefs: string[];
  currency: string;
  lines: { name: string; sku: string; quantity: number; unitPrice: Minor; lineTotal: Minor }[];
};

/**
 * Creates the order and takes the stock in ONE transaction, using prices read from the database
 * (never from the browser). If the stock is not there, nothing is created. The payment is taken
 * afterwards; if it fails, `cancelSale` puts the stock back.
 */
export const createPendingSale = (a: {
  businessId: string; branchId: string; cashierId: string; customerId: string | null;
  lines: { variantId: string; quantity: number }[]; discount: DiscountInput; paymentCount: number;
  validate: (totals: Totals) => void;
}) =>
  db.$transaction(async (tx): Promise<PendingSale> => {
    const branch = await tx.branch.findFirst({ where: { id: a.branchId, businessId: a.businessId, isActive: true }, select: { id: true, name: true } });
    if (!branch) throw new InventoryError("That branch is not available.");
    if (a.customerId && !(await tx.customer.findFirst({ where: { id: a.customerId, businessId: a.businessId }, select: { id: true } }))) throw new InventoryError("That customer was not found.");

    const biz = await tx.business.findUniqueOrThrow({ where: { id: a.businessId }, select: { taxRate: true, taxInclusive: true, currency: true } });
    const ids = a.lines.map((l) => l.variantId);
    const variants = await tx.productVariant.findMany({
      where: { id: { in: ids }, businessId: a.businessId, isActive: true, product: { isActive: true, archivedAt: null } },
      select: { id: true, name: true, sku: true, sellingPrice: true, costPrice: true, minStock: true, product: { select: { name: true, taxable: true, trackStock: true } } },
    });
    if (variants.length !== ids.length) throw new InventoryError("Some items are no longer for sale. Remove them and try again.");
    const byId = new Map(variants.map((v) => [v.id, v]));

    const priced = a.lines.map((l) => {
      const v = byId.get(l.variantId)!;
      return {
        variantId: v.id, quantity: l.quantity, sku: v.sku, minStock: v.minStock, price: minor(v.sellingPrice), cost: minor(v.costPrice),
        taxable: v.product.taxable, track: v.product.trackStock, productName: v.product.name, variantName: v.name,
        name: v.name !== "Default" ? `${v.product.name} \u2014 ${v.name}` : v.product.name,
      };
    });
    const totals = calcTotals({
      lines: priced.map((p) => ({ unitPrice: p.price, quantity: p.quantity, taxable: p.taxable })),
      discount: a.discount, taxRate: Number(biz.taxRate), taxInclusive: biz.taxInclusive,
    });
    a.validate(totals);

    const receiptSeq = await tx.documentSequence.upsert({
      where: { businessId_key: { businessId: a.businessId, key: "receipt" } }, create: { businessId: a.businessId, key: "receipt", value: 1 }, update: { value: { increment: 1 } }, select: { value: true },
    });
    const paySeq = await tx.documentSequence.upsert({
      where: { businessId_key: { businessId: a.businessId, key: "payment" } }, create: { businessId: a.businessId, key: "payment", value: a.paymentCount }, update: { value: { increment: a.paymentCount } }, select: { value: true },
    });
    const receiptNumber = `RCT-${String(receiptSeq.value).padStart(6, "0")}`;
    const paymentRefs = Array.from({ length: a.paymentCount }, (_, i) => `TXN-${paySeq.value - a.paymentCount + 1 + i}`);

    const parts = allocateAcrossLines(priced.map((p) => ({ gross: p.price * p.quantity })), totals.discountAmount, totals.taxAmount);
    const order = await tx.order.create({
      data: {
        businessId: a.businessId, branchId: a.branchId, receiptNumber, customerId: a.customerId, cashierId: a.cashierId,
        status: "PENDING", paymentStatus: "UNPAID",
        subtotal: fromMinor(totals.subtotal), discountType: a.discount.type,
        discountValue: a.discount.type === "PERCENT" ? a.discount.value.toFixed(2) : a.discount.type === "FIXED" ? fromMinor(a.discount.value) : "0",
        discountAmount: fromMinor(totals.discountAmount), taxRate: Number(biz.taxRate).toFixed(2), taxAmount: fromMinor(totals.taxAmount), total: fromMinor(totals.total),
        items: {
          create: priced.map((p, i) => ({
            businessId: a.businessId, variantId: p.variantId, productName: p.productName, variantName: p.variantName, sku: p.sku, quantity: p.quantity,
            unitPrice: fromMinor(p.price), unitCost: fromMinor(p.cost), discountAmount: fromMinor(parts[i]!.discount), taxAmount: fromMinor(parts[i]!.tax), lineTotal: fromMinor(parts[i]!.total),
          })),
        },
      },
      select: { id: true },
    });

    // Lock stock rows in a fixed order so two simultaneous sales cannot deadlock each other.
    for (const p of [...priced].sort((x, y) => x.variantId.localeCompare(y.variantId))) {
      if (!p.track) continue;
      try {
        const change = await applyStockChange(tx, { businessId: a.businessId, branchId: a.branchId, variantId: p.variantId, type: "SALE", delta: -p.quantity, reason: `Sale ${receiptNumber}`, refType: "order", refId: order.id, userId: a.cashierId, unitCost: fromMinor(p.cost) });
        if (crossedBelowMinimum(change.before, change.after, p.minStock)) {
          await tx.notification.create({
            data: {
              businessId: a.businessId, type: "LOW_STOCK",
              title: change.after === 0 ? `Out of stock: ${p.name}` : `Low stock: ${p.name} (${change.after} left)`,
              body: `${branch.name}. The minimum is ${p.minStock}. Reorder or transfer stock.`,
            },
          });
        }
      } catch (e) {
        if (e instanceof InventoryError) throw new InventoryError(`Not enough stock for ${p.name}.`);
        throw e;
      }
    }
    return {
      orderId: order.id, receiptNumber, totals, paymentRefs, currency: biz.currency,
      lines: priced.map((p, i) => ({ name: p.name, sku: p.sku, quantity: p.quantity, unitPrice: p.price, lineTotal: parts[i]!.total })),
    };
  }, { timeout: 30_000 });

/* ───────────── sale: phase 3, settle or cancel ───────────── */

export type AttemptedPayment = {
  reference: string; method: "CASH" | "TRANSFER" | "CARD" | "OTHER"; amount: Minor; result: ChargeResult; cardBrand?: string; cardLast4?: string;
};

const paymentData = (businessId: string, orderId: string, p: AttemptedPayment, status: "SETTLED" | "PENDING" | "FAILED" | "REFUNDED") => ({
  businessId, orderId, reference: p.reference, method: p.method, amount: fromMinor(p.amount), status,
  provider: p.result.provider, providerRef: p.result.providerRef, isSimulated: p.result.isSimulated,
  cardBrand: p.method === "CARD" ? (p.cardBrand || null) : null, cardLast4: p.method === "CARD" ? (p.cardLast4 || null) : null,
  paidAt: status === "SETTLED" ? new Date() : null,
});

export const finalizeSale = (a: { businessId: string; orderId: string; cashierId: string; total: Minor; changeDue: Minor; payments: AttemptedPayment[] }) =>
  db.$transaction(async (tx) => {
    for (const p of a.payments) await tx.payment.create({ data: paymentData(a.businessId, a.orderId, p, "SETTLED"), select: { id: true } });
    await tx.order.update({
      where: { id: a.orderId },
      data: { status: "COMPLETED", paymentStatus: "PAID", amountPaid: fromMinor(a.total), changeDue: fromMinor(a.changeDue), completedAt: new Date() },
      select: { id: true },
    });
    await tx.auditLog.create({ data: { businessId: a.businessId, actorId: a.cashierId, action: "sale.completed", entityType: "Order", entityId: a.orderId, metadata: { total: fromMinor(a.total), payments: a.payments.length } } });
  });

/** Payment failed: put the stock back, keep a record of the attempts, mark the order cancelled. */
export const cancelSale = (a: { businessId: string; orderId: string; cashierId: string; attempts: AttemptedPayment[]; reason: string }) =>
  db.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: a.orderId, businessId: a.businessId, status: "PENDING" },
      select: { id: true, branchId: true, receiptNumber: true, items: { select: { variantId: true, quantity: true, unitCost: true, variant: { select: { product: { select: { trackStock: true } } } } } } },
    });
    if (!order) return;
    for (const it of [...order.items].sort((x, y) => x.variantId.localeCompare(y.variantId))) {
      if (!it.variant.product.trackStock) continue;
      await applyStockChange(tx, { businessId: a.businessId, branchId: order.branchId, variantId: it.variantId, type: "RETURN", delta: it.quantity, reason: `Sale ${order.receiptNumber} cancelled: payment failed`, refType: "order", refId: order.id, userId: a.cashierId, unitCost: it.unitCost.toString() });
    }
    for (const p of a.attempts) {
      // A payment that did settle before a later one failed is reversed (simulated providers move no money).
      await tx.payment.create({ data: paymentData(a.businessId, a.orderId, p, p.result.status === "SETTLED" ? "REFUNDED" : "FAILED"), select: { id: true } });
    }
    await tx.order.update({ where: { id: a.orderId }, data: { status: "CANCELLED", note: a.reason.slice(0, 200) }, select: { id: true } });
    await tx.auditLog.create({ data: { businessId: a.businessId, actorId: a.cashierId, action: "sale.cancelled", entityType: "Order", entityId: a.orderId, metadata: { reason: a.reason } } });
  });

/* ───────────── history and detail ───────────── */

export type OrderListRow = { id: string; receiptNumber: string; status: OrderStatus; total: Dec; createdAt: Date; customer: string; items: number; branch: string };

export async function listOrders(a: { businessId: string; branchIds: string[] | null; q: string; status: string; page: number }) {
  const branch = a.branchIds ? Prisma.sql`AND o."branchId" IN (${Prisma.join(a.branchIds)})` : Prisma.empty;
  const status = a.status !== "all" ? Prisma.sql`AND o.status::text = ${a.status}` : Prisma.empty;
  const like = `%${escapeLike(a.q)}%`;
  const search = a.q ? Prisma.sql`AND (o."receiptNumber" ILIKE ${like} OR c.name ILIKE ${like} OR c.phone ILIKE ${like})` : Prisma.empty;
  const from = Prisma.sql`
    FROM orders o
    JOIN branches b ON b.id = o."branchId" AND b."businessId" = o."businessId"
    LEFT JOIN customers c ON c.id = o."customerId" AND c."businessId" = o."businessId"
    WHERE o."businessId" = ${a.businessId} ${branch} ${status} ${search}`;
  const offset = (a.page - 1) * PAGE_SIZE;
  const [rows, count] = await Promise.all([
    db.$queryRaw<OrderListRow[]>`
      SELECT o.id, o."receiptNumber", o.status::text AS status, o.total, o."createdAt", COALESCE(c.name, 'Walk-in customer') AS customer,
             (SELECT COUNT(*) FROM order_items i WHERE i."orderId" = o.id)::int AS items, b.name AS branch
      ${from} ORDER BY o."createdAt" DESC, o.id DESC LIMIT ${PAGE_SIZE} OFFSET ${offset}`,
    db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n ${from}`,
  ]);
  return { rows, total: Number(count[0]!.n) };
}

export const getOrderDetail = (businessId: string, orderId: string) =>
  db.order.findFirst({
    where: { id: orderId, businessId },
    select: {
      id: true, receiptNumber: true, status: true, branchId: true, cashierId: true, createdAt: true, completedAt: true,
      subtotal: true, discountAmount: true, discountType: true, discountValue: true, taxRate: true, taxAmount: true, total: true, amountPaid: true, changeDue: true, note: true,
      branch: { select: { name: true, city: true } },
      customer: { select: { name: true, email: true, phone: true } },
      items: { orderBy: { productName: "asc" }, select: { id: true, productName: true, variantName: true, sku: true, quantity: true, unitPrice: true, lineTotal: true } },
      payments: { orderBy: { createdAt: "asc" }, select: { reference: true, method: true, amount: true, status: true, isSimulated: true, cardBrand: true, cardLast4: true } },
      refunds: { orderBy: { createdAt: "asc" }, select: { reference: true, amount: true, reason: true, createdAt: true, items: { select: { orderItemId: true, quantity: true } } } },
    },
  });

/* ───────────── refund ───────────── */

export const createRefund = (a: {
  businessId: string; userId: string; orderId: string; reason: string;
  items: { orderItemId: string; quantity: number; restock: boolean }[];
  assertBranch: (branchId: string) => void;
}) =>
  db.$transaction(async (tx) => {
    // Serialise refunds on the same order so two clerks cannot refund the same unit twice.
    await tx.$queryRaw`SELECT id FROM orders WHERE id = ${a.orderId} AND "businessId" = ${a.businessId} FOR UPDATE`;
    const order = await tx.order.findFirst({
      where: { id: a.orderId, businessId: a.businessId },
      select: {
        id: true, branchId: true, status: true, receiptNumber: true,
        items: { select: { id: true, quantity: true, lineTotal: true, unitCost: true, variantId: true, variant: { select: { product: { select: { trackStock: true } } } } } },
        refunds: { select: { items: { select: { orderItemId: true, quantity: true } } } },
      },
    });
    if (!order) throw new InventoryError("That sale was not found.");
    a.assertBranch(order.branchId);
    if (order.status !== "COMPLETED" && order.status !== "PARTIALLY_REFUNDED") throw new InventoryError("Only completed sales can be refunded.");

    const refundedQty = new Map<string, number>();
    for (const r of order.refunds) for (const i of r.items) refundedQty.set(i.orderItemId, (refundedQty.get(i.orderItemId) ?? 0) + i.quantity);
    const itemById = new Map(order.items.map((i) => [i.id, i]));

    let amount = 0;
    for (const req of a.items) {
      const item = itemById.get(req.orderItemId);
      if (!item) throw new InventoryError("One of the items is not part of this sale.");
      const already = refundedQty.get(item.id) ?? 0;
      if (req.quantity > item.quantity - already) throw new InventoryError(`Only ${item.quantity - already} unit(s) left to refund on one of the items.`);
      amount += refundLineAmount(minor(item.lineTotal), item.quantity, already, req.quantity);
    }

    const seq = await tx.documentSequence.upsert({
      where: { businessId_key: { businessId: a.businessId, key: "refund" } }, create: { businessId: a.businessId, key: "refund", value: 1 }, update: { value: { increment: 1 } }, select: { value: true },
    });
    const reference = `RFD-${String(seq.value).padStart(4, "0")}`;
    const refund = await tx.refund.create({
      data: {
        businessId: a.businessId, orderId: a.orderId, reference, amount: fromMinor(amount), reason: a.reason || null, createdById: a.userId,
        items: { create: a.items.map((i) => ({ businessId: a.businessId, orderItemId: i.orderItemId, quantity: i.quantity, restock: i.restock })) },
      },
      select: { id: true },
    });

    for (const req of [...a.items].sort((x, y) => x.orderItemId.localeCompare(y.orderItemId))) {
      const item = itemById.get(req.orderItemId)!;
      if (req.restock && item.variant.product.trackStock) {
        await applyStockChange(tx, { businessId: a.businessId, branchId: order.branchId, variantId: item.variantId, type: "RETURN", delta: req.quantity, reason: `Refund ${reference} (${order.receiptNumber})`, refType: "refund", refId: refund.id, userId: a.userId, unitCost: item.unitCost.toString() });
      }
    }

    const full = order.items.every((i) => (refundedQty.get(i.id) ?? 0) + (a.items.find((r) => r.orderItemId === i.id)?.quantity ?? 0) >= i.quantity);
    await tx.order.update({ where: { id: a.orderId }, data: { status: full ? "REFUNDED" : "PARTIALLY_REFUNDED", ...(full ? { paymentStatus: "REFUNDED" as const } : {}) }, select: { id: true } });
    if (full) await tx.payment.updateMany({ where: { orderId: a.orderId, businessId: a.businessId, status: "SETTLED" }, data: { status: "REFUNDED" } });
    await tx.auditLog.create({ data: { businessId: a.businessId, actorId: a.userId, action: "sale.refunded", entityType: "Order", entityId: a.orderId, metadata: { reference, amount: fromMinor(amount), full } } });
    return { reference, amount, full };
  }, { timeout: 30_000 });
