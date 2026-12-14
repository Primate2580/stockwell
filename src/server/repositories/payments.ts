import "server-only";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { PAGE_SIZE, escapeLike } from "@/lib/inventory";
import type { PaymentQuery } from "@/server/validation/admin";

type Dec = Prisma.Decimal | string | number;
export type PayScope = { businessId: string; branchIds: string[] | null };
const branch = (s: PayScope) => (s.branchIds ? Prisma.sql`AND o."branchId" IN (${Prisma.join(s.branchIds)})` : Prisma.empty);
/** Money that reached the business: settled payments, including ones refunded later (refunds are shown separately). */
const COLLECTED = Prisma.sql`('SETTLED', 'REFUNDED')`;

export type PaymentTotals = { collected: Dec; settled: number; failed: number; pending: number; pendingAmount: Dec };

export async function paymentTotals(s: PayScope, from: Date, to: Date): Promise<PaymentTotals> {
  const rows = await db.$queryRaw<PaymentTotals[]>`
    SELECT COALESCE(SUM(p.amount) FILTER (WHERE p.status IN ${COLLECTED}), 0) AS collected,
           COUNT(*) FILTER (WHERE p.status IN ${COLLECTED})::int AS settled,
           COUNT(*) FILTER (WHERE p.status = 'FAILED')::int AS failed,
           COUNT(*) FILTER (WHERE p.status = 'PENDING')::int AS pending,
           COALESCE(SUM(p.amount) FILTER (WHERE p.status = 'PENDING'), 0) AS "pendingAmount"
    FROM payments p JOIN orders o ON o.id = p."orderId" AND o."businessId" = p."businessId"
    WHERE p."businessId" = ${s.businessId} AND p."createdAt" >= ${from} AND p."createdAt" < ${to} ${branch(s)}`;
  return rows[0]!;
}

export const channelShares = (s: PayScope, from: Date) =>
  db.$queryRaw<{ method: string; amount: Dec }[]>`
    SELECT p.method::text AS method, SUM(p.amount) AS amount
    FROM payments p JOIN orders o ON o.id = p."orderId" AND o."businessId" = p."businessId"
    WHERE p."businessId" = ${s.businessId} AND p.status IN ${COLLECTED} AND p."createdAt" >= ${from} ${branch(s)}
    GROUP BY p.method ORDER BY SUM(p.amount) DESC`;

export async function dailyCollections(s: PayScope, from: Date, timeZone: string) {
  const [paid, refunded] = await Promise.all([
    db.$queryRaw<{ day: string; amount: Dec }[]>`
      SELECT to_char(date_trunc('day', p."createdAt" AT TIME ZONE ${timeZone}), 'YYYY-MM-DD') AS day, SUM(p.amount) AS amount
      FROM payments p JOIN orders o ON o.id = p."orderId" AND o."businessId" = p."businessId"
      WHERE p."businessId" = ${s.businessId} AND p.status IN ${COLLECTED} AND p."createdAt" >= ${from} ${branch(s)}
      GROUP BY 1`,
    db.$queryRaw<{ day: string; amount: Dec }[]>`
      SELECT to_char(date_trunc('day', r."createdAt" AT TIME ZONE ${timeZone}), 'YYYY-MM-DD') AS day, SUM(r.amount) AS amount
      FROM refunds r JOIN orders o ON o.id = r."orderId" AND o."businessId" = r."businessId"
      WHERE r."businessId" = ${s.businessId} AND r."createdAt" >= ${from} ${branch(s)}
      GROUP BY 1`,
  ]);
  return { paid, refunded };
}

export type PaymentRow = {
  id: string; reference: string; method: string; status: string; amount: Dec; createdAt: Date; isSimulated: boolean;
  cardBrand: string | null; cardLast4: string | null; receiptNumber: string; customer: string | null;
};

function listFrom(s: PayScope, q: PaymentQuery) {
  const status = q.status !== "all" ? Prisma.sql`AND p.status::text = ${q.status}` : Prisma.empty;
  const like = `%${escapeLike(q.q)}%`;
  const search = q.q ? Prisma.sql`AND (p.reference ILIKE ${like} OR o."receiptNumber" ILIKE ${like} OR c.name ILIKE ${like})` : Prisma.empty;
  const branchSel = q.branch ? Prisma.sql`AND o."branchId" = ${q.branch}` : Prisma.empty;
  return Prisma.sql`
    FROM payments p
    JOIN orders o ON o.id = p."orderId" AND o."businessId" = p."businessId"
    LEFT JOIN customers c ON c.id = o."customerId" AND c."businessId" = o."businessId"
    WHERE p."businessId" = ${s.businessId} ${branch(s)} ${branchSel} ${status} ${search}`;
}

export async function listPayments(s: PayScope, q: PaymentQuery, opts: { all?: boolean } = {}) {
  const from = listFrom(s, q);
  const limit = opts.all ? 5000 : PAGE_SIZE;
  const offset = opts.all ? 0 : (q.page - 1) * PAGE_SIZE;
  const [rows, count] = await Promise.all([
    db.$queryRaw<PaymentRow[]>`
      SELECT p.id, p.reference, p.method::text AS method, p.status::text AS status, p.amount, p."createdAt", p."isSimulated",
             p."cardBrand", p."cardLast4", o."receiptNumber", c.name AS customer
      ${from} ORDER BY p."createdAt" DESC, p.id DESC LIMIT ${limit} OFFSET ${offset}`,
    db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n ${from}`,
  ]);
  return { rows, total: Number(count[0]!.n) };
}
