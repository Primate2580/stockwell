import "server-only";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";

/**
 * Read-only queries behind the Overview screen. Every query is scoped by businessId, and by branch
 * when `branchIds` is set (a member limited to some branches, or a branch picked in the switcher).
 * Money columns come back as Decimal; the service converts them to integer minor units.
 */
export type Scope = { businessId: string; branchIds: string[] | null };

const SOLD = Prisma.sql`('COMPLETED', 'PARTIALLY_REFUNDED')`;
const orderBranch = (s: Scope) => (s.branchIds ? Prisma.sql`AND o."branchId" IN (${Prisma.join(s.branchIds)})` : Prisma.empty);

export type SalesTotal = { total: Prisma.Decimal | string | number | null; orders: bigint | number };

export const dashboardRepository = {
  /** Start of the current local day (in the business time zone) as an instant. */
  localDayStart: async (timeZone: string): Promise<Date> => {
    const rows = await db.$queryRaw<{ start: Date }[]>`SELECT (date_trunc('day', now() AT TIME ZONE ${timeZone}) AT TIME ZONE ${timeZone}) AS start`;
    return rows[0]!.start;
  },

  salesBetween: async (s: Scope, from: Date, to: Date): Promise<SalesTotal> => {
    const rows = await db.$queryRaw<SalesTotal[]>`
      SELECT COALESCE(SUM(o.total), 0) AS total, COUNT(*) AS orders
      FROM orders o
      WHERE o."businessId" = ${s.businessId} AND o.status IN ${SOLD}
        AND o."createdAt" >= ${from} AND o."createdAt" < ${to} ${orderBranch(s)}`;
    return rows[0]!;
  },

  /** Expenses on local calendar days fromDay..toDay inclusive (YYYY-MM-DD). With a branch filter, only expenses booked to those branches. */
  expensesBetweenDays: async (s: Scope, fromDay: string, toDay: string): Promise<Prisma.Decimal | string | number> => {
    const branch = s.branchIds ? Prisma.sql`AND e."branchId" IN (${Prisma.join(s.branchIds)})` : Prisma.empty;
    const rows = await db.$queryRaw<{ total: Prisma.Decimal | string | number }[]>`
      SELECT COALESCE(SUM(e.amount), 0) AS total
      FROM expenses e
      WHERE e."businessId" = ${s.businessId}
        AND e."incurredOn" >= ${fromDay}::date AND e."incurredOn" <= ${toDay}::date ${branch}`;
    return rows[0]!.total;
  },

  /** Daily gross sales and gross profit (sales minus cost of goods, from the unit cost saved on each sale line). */
  dailySeries: (s: Scope, from: Date, timeZone: string) =>
    db.$queryRaw<{ day: string; sales: Prisma.Decimal | string | number; profit: Prisma.Decimal | string | number }[]>`
      SELECT to_char(date_trunc('day', o."createdAt" AT TIME ZONE ${timeZone}), 'YYYY-MM-DD') AS day,
             SUM(o.total) AS sales,
             SUM(o.total) - COALESCE(SUM(c.cogs), 0) AS profit
      FROM orders o
      LEFT JOIN (
        SELECT oi."orderId", SUM(oi."unitCost" * oi.quantity) AS cogs
        FROM order_items oi
        JOIN orders o2 ON o2.id = oi."orderId" AND o2."businessId" = oi."businessId"
        WHERE oi."businessId" = ${s.businessId} AND o2."createdAt" >= ${from}
        GROUP BY oi."orderId"
      ) c ON c."orderId" = o.id
      WHERE o."businessId" = ${s.businessId} AND o.status IN ${SOLD} AND o."createdAt" >= ${from} ${orderBranch(s)}
      GROUP BY 1 ORDER BY 1`,

  /** Stock on hand valued at cost price. */
  inventoryValue: async (s: Scope): Promise<Prisma.Decimal | string | number> => {
    const branch = s.branchIds ? Prisma.sql`AND sl."branchId" IN (${Prisma.join(s.branchIds)})` : Prisma.empty;
    const rows = await db.$queryRaw<{ total: Prisma.Decimal | string | number }[]>`
      SELECT COALESCE(SUM(sl.quantity * pv."costPrice"), 0) AS total
      FROM stock_levels sl
      JOIN product_variants pv ON pv.id = sl."variantId" AND pv."businessId" = sl."businessId"
      WHERE sl."businessId" = ${s.businessId} AND sl.quantity > 0 ${branch}`;
    return rows[0]!.total;
  },

  /** Variants with some stock, but below their minimum (quantity added up over the chosen branches). */
  lowStockCount: async (s: Scope): Promise<number> => {
    const branch = s.branchIds ? Prisma.sql`AND sl."branchId" IN (${Prisma.join(s.branchIds)})` : Prisma.empty;
    const rows = await db.$queryRaw<{ n: bigint | number }[]>`
      SELECT COUNT(*) AS n FROM (
        SELECT pv.id
        FROM product_variants pv
        JOIN products p ON p.id = pv."productId" AND p."businessId" = pv."businessId"
        LEFT JOIN stock_levels sl ON sl."variantId" = pv.id AND sl."businessId" = pv."businessId" ${branch}
        WHERE pv."businessId" = ${s.businessId} AND pv."isActive" AND p."isActive" AND p."trackStock" AND p."archivedAt" IS NULL AND pv."minStock" > 0
        GROUP BY pv.id, pv."minStock"
        HAVING COALESCE(SUM(sl.quantity), 0) > 0 AND COALESCE(SUM(sl.quantity), 0) < pv."minStock"
      ) low`;
    return Number(rows[0]!.n);
  },

  skuCount: (businessId: string) =>
    db.productVariant.count({ where: { businessId, isActive: true, product: { isActive: true, archivedAt: null } } }),

  customerCount: (businessId: string) => db.customer.count({ where: { businessId } }),

  pendingOrders: (s: Scope) =>
    db.order.count({ where: { businessId: s.businessId, status: "PENDING", ...(s.branchIds ? { branchId: { in: s.branchIds } } : {}) } }),

  topSelling: (s: Scope, from: Date, limit: number) =>
    db.$queryRaw<{ name: string; variant: string; units: number; revenue: Prisma.Decimal | string | number }[]>`
      SELECT MAX(oi."productName") AS name, MAX(oi."variantName") AS variant,
             SUM(oi.quantity)::int AS units, SUM(oi."lineTotal") AS revenue
      FROM order_items oi
      JOIN orders o ON o.id = oi."orderId" AND o."businessId" = oi."businessId"
      WHERE oi."businessId" = ${s.businessId} AND o.status IN ${SOLD} AND o."createdAt" >= ${from} ${orderBranch(s)}
      GROUP BY oi."variantId"
      ORDER BY SUM(oi."lineTotal") DESC
      LIMIT ${limit}`,

  recentPayments: (s: Scope, take: number) =>
    db.payment.findMany({
      where: { businessId: s.businessId, ...(s.branchIds ? { order: { branchId: { in: s.branchIds } } } : {}) },
      orderBy: { createdAt: "desc" },
      take,
      select: {
        id: true, reference: true, method: true, status: true, amount: true, isSimulated: true, cardBrand: true,
        order: { select: { customer: { select: { name: true, city: true } } } },
      },
    }),

  recentAudit: (businessId: string, take: number) =>
    db.auditLog.findMany({
      where: { businessId },
      orderBy: { createdAt: "desc" },
      take,
      select: { id: true, action: true, metadata: true, actorId: true, createdAt: true },
    }),

  userNames: (ids: string[]) =>
    ids.length === 0 ? Promise.resolve([]) : db.user.findMany({ where: { id: { in: ids } }, select: { id: true, firstName: true, lastName: true } }),

  branches: (businessId: string, branchIds: string[] | null) =>
    db.branch.findMany({
      where: { businessId, isActive: true, ...(branchIds ? { id: { in: branchIds } } : {}) },
      orderBy: [{ isHeadquarters: "desc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
};
