import "server-only";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";

type Dec = Prisma.Decimal | string | number;
export type RepScope = { businessId: string; branchIds: string[] | null };
const SOLD = Prisma.sql`('COMPLETED', 'PARTIALLY_REFUNDED')`;
const branch = (s: RepScope) => (s.branchIds ? Prisma.sql`AND o."branchId" IN (${Prisma.join(s.branchIds)})` : Prisma.empty);
const window = (s: RepScope, from: Date) => Prisma.sql`o."businessId" = ${s.businessId} AND o.status IN ${SOLD} AND o."createdAt" >= ${from} ${branch(s)}`;

export type ReportTotals = { sales: Dec; orders: number; discounts: Dec; tax: Dec };

export async function totals(s: RepScope, from: Date): Promise<ReportTotals> {
  const rows = await db.$queryRaw<ReportTotals[]>`
    SELECT COALESCE(SUM(o.total), 0) AS sales, COUNT(*)::int AS orders, COALESCE(SUM(o."discountAmount"), 0) AS discounts, COALESCE(SUM(o."taxAmount"), 0) AS tax
    FROM orders o WHERE ${window(s, from)}`;
  return rows[0]!;
}

export async function refundsTotal(s: RepScope, from: Date): Promise<Dec> {
  const rows = await db.$queryRaw<{ total: Dec }[]>`
    SELECT COALESCE(SUM(r.amount), 0) AS total FROM refunds r JOIN orders o ON o.id = r."orderId" AND o."businessId" = r."businessId"
    WHERE r."businessId" = ${s.businessId} AND r."createdAt" >= ${from} ${branch(s)}`;
  return rows[0]!.total;
}

/** Profit on goods sold: line total without tax, minus what the goods cost. */
export async function grossProfit(s: RepScope, from: Date): Promise<Dec> {
  const rows = await db.$queryRaw<{ profit: Dec }[]>`
    SELECT COALESCE(SUM(oi."lineTotal" - oi."taxAmount" - oi."unitCost" * oi.quantity), 0) AS profit
    FROM order_items oi JOIN orders o ON o.id = oi."orderId" AND o."businessId" = oi."businessId"
    WHERE ${window(s, from)}`;
  return rows[0]!.profit;
}

export const topProducts = (s: RepScope, from: Date) =>
  db.$queryRaw<{ name: string; variant: string; units: number; revenue: Dec; profit: Dec }[]>`
    SELECT MAX(oi."productName") AS name, MAX(oi."variantName") AS variant, SUM(oi.quantity)::int AS units, SUM(oi."lineTotal") AS revenue,
           SUM(oi."lineTotal" - oi."taxAmount" - oi."unitCost" * oi.quantity) AS profit
    FROM order_items oi JOIN orders o ON o.id = oi."orderId" AND o."businessId" = oi."businessId"
    WHERE ${window(s, from)} GROUP BY oi."variantId" ORDER BY SUM(oi."lineTotal") DESC LIMIT 10`;

export const byCategory = (s: RepScope, from: Date) =>
  db.$queryRaw<{ name: string; units: number; revenue: Dec }[]>`
    SELECT COALESCE(c.name, 'Uncategorised') AS name, SUM(oi.quantity)::int AS units, SUM(oi."lineTotal") AS revenue
    FROM order_items oi
    JOIN orders o ON o.id = oi."orderId" AND o."businessId" = oi."businessId"
    JOIN product_variants pv ON pv.id = oi."variantId" AND pv."businessId" = oi."businessId"
    JOIN products p ON p.id = pv."productId" AND p."businessId" = pv."businessId"
    LEFT JOIN categories c ON c.id = p."categoryId" AND c."businessId" = p."businessId"
    WHERE ${window(s, from)} GROUP BY COALESCE(c.name, 'Uncategorised') ORDER BY SUM(oi."lineTotal") DESC LIMIT 12`;

export const byBranch = (s: RepScope, from: Date) =>
  db.$queryRaw<{ name: string; orders: number; revenue: Dec }[]>`
    SELECT b.name, COUNT(*)::int AS orders, SUM(o.total) AS revenue
    FROM orders o JOIN branches b ON b.id = o."branchId" AND b."businessId" = o."businessId"
    WHERE ${window(s, from)} GROUP BY b.name ORDER BY SUM(o.total) DESC`;

export const byCashier = (s: RepScope, from: Date) =>
  db.$queryRaw<{ name: string; orders: number; revenue: Dec }[]>`
    SELECT COALESCE(NULLIF(TRIM(u."firstName" || ' ' || u."lastName"), ''), 'Unknown') AS name, COUNT(*)::int AS orders, SUM(o.total) AS revenue
    FROM orders o LEFT JOIN users u ON u.id = o."cashierId"
    WHERE ${window(s, from)} GROUP BY 1 ORDER BY SUM(o.total) DESC LIMIT 10`;

export const byMethod = (s: RepScope, from: Date) =>
  db.$queryRaw<{ method: string; payments: number; amount: Dec }[]>`
    SELECT p.method::text AS method, COUNT(*)::int AS payments, SUM(p.amount) AS amount
    FROM payments p JOIN orders o ON o.id = p."orderId" AND o."businessId" = p."businessId"
    WHERE p."businessId" = ${s.businessId} AND p.status IN ('SETTLED', 'REFUNDED') AND p."createdAt" >= ${from} ${branch(s)}
    GROUP BY p.method ORDER BY SUM(p.amount) DESC`;

export const daily = (s: RepScope, from: Date, timeZone: string) =>
  db.$queryRaw<{ day: string; orders: number; sales: Dec; discounts: Dec; tax: Dec; profit: Dec }[]>`
    SELECT to_char(date_trunc('day', o."createdAt" AT TIME ZONE ${timeZone}), 'YYYY-MM-DD') AS day,
           COUNT(*)::int AS orders, SUM(o.total) AS sales, SUM(o."discountAmount") AS discounts, SUM(o."taxAmount") AS tax,
           SUM(o.total) - SUM(o."taxAmount") - COALESCE(SUM(c.cogs), 0) AS profit
    FROM orders o
    LEFT JOIN (
      SELECT oi."orderId", SUM(oi."unitCost" * oi.quantity) AS cogs FROM order_items oi
      JOIN orders o2 ON o2.id = oi."orderId" AND o2."businessId" = oi."businessId"
      WHERE oi."businessId" = ${s.businessId} AND o2."createdAt" >= ${from} GROUP BY oi."orderId"
    ) c ON c."orderId" = o.id
    WHERE ${window(s, from)} GROUP BY 1 ORDER BY 1`;
