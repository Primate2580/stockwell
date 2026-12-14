import "server-only";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { PAGE_SIZE, escapeLike } from "@/lib/inventory";
import type { ExpenseInput, ExpenseQuery } from "@/server/validation/directory";
import { InventoryError } from "./inventory";

type Dec = Prisma.Decimal | string | number;
export type ExpenseRow = {
  id: string; category: string; description: string; amount: Dec; paymentMethod: string | null; incurredOn: Date;
  branchId: string | null; branchName: string | null; supplierId: string | null; supplierName: string | null; createdBy: string | null;
};

function filters(businessId: string, branchIds: string[] | null, q: ExpenseQuery) {
  const conds: Prisma.Sql[] = [Prisma.sql`e."businessId" = ${businessId}`];
  if (branchIds) conds.push(Prisma.sql`e."branchId" IN (${Prisma.join(branchIds)})`);
  if (q.branch) conds.push(Prisma.sql`e."branchId" = ${q.branch}`);
  if (q.category) conds.push(Prisma.sql`e.category = ${q.category}`);
  if (q.range !== "all") conds.push(Prisma.sql`e."incurredOn" >= (CURRENT_DATE - ${Number(q.range)}::int)`);
  if (q.q) {
    const like = `%${escapeLike(q.q)}%`;
    conds.push(Prisma.sql`(e.description ILIKE ${like} OR e.category ILIKE ${like})`);
  }
  return Prisma.join(conds, " AND ");
}

export async function listExpenses(businessId: string, branchIds: string[] | null, q: ExpenseQuery) {
  const where = filters(businessId, branchIds, q);
  const offset = (q.page - 1) * PAGE_SIZE;
  const [rows, agg, categories] = await Promise.all([
    db.$queryRaw<ExpenseRow[]>`
      SELECT e.id, e.category, e.description, e.amount, e."paymentMethod"::text AS "paymentMethod", e."incurredOn",
             e."branchId", b.name AS "branchName", e."supplierId", s.name AS "supplierName",
             NULLIF(TRIM(u."firstName" || ' ' || u."lastName"), '') AS "createdBy"
      FROM expenses e
      LEFT JOIN branches b ON b.id = e."branchId" AND b."businessId" = e."businessId"
      LEFT JOIN suppliers s ON s.id = e."supplierId" AND s."businessId" = e."businessId"
      LEFT JOIN users u ON u.id = e."createdById"
      WHERE ${where}
      ORDER BY e."incurredOn" DESC, e."createdAt" DESC LIMIT ${PAGE_SIZE} OFFSET ${offset}`,
    db.$queryRaw<{ n: bigint; total: Dec }[]>`SELECT COUNT(*) AS n, COALESCE(SUM(e.amount), 0) AS total FROM expenses e WHERE ${where}`,
    db.$queryRaw<{ category: string }[]>`SELECT DISTINCT category FROM expenses WHERE "businessId" = ${businessId} ORDER BY category ASC LIMIT 100`,
  ]);
  return { rows, total: Number(agg[0]!.n), sum: agg[0]!.total, categories: categories.map((c) => c.category) };
}

const data = (d: ExpenseInput) => ({
  category: d.category, description: d.description, amount: d.amount, incurredOn: new Date(`${d.incurredOn}T00:00:00.000Z`),
  branchId: d.branchId || null, supplierId: d.supplierId || null, paymentMethod: (d.paymentMethod || null) as "CASH" | "TRANSFER" | "CARD" | "OTHER" | null,
});

async function checkRefs(tx: Prisma.TransactionClient, businessId: string, d: ExpenseInput) {
  if (d.branchId && !(await tx.branch.findFirst({ where: { id: d.branchId, businessId }, select: { id: true } }))) throw new InventoryError("That branch was not found.");
  if (d.supplierId && !(await tx.supplier.findFirst({ where: { id: d.supplierId, businessId }, select: { id: true } }))) throw new InventoryError("That supplier was not found.");
}

export const createExpense = (businessId: string, userId: string, d: ExpenseInput) =>
  db.$transaction(async (tx) => {
    await checkRefs(tx, businessId, d);
    const e = await tx.expense.create({ data: { businessId, createdById: userId, ...data(d) }, select: { id: true } });
    await tx.auditLog.create({ data: { businessId, actorId: userId, action: "expense.created", entityType: "Expense", entityId: e.id, metadata: { category: d.category, amount: d.amount } } });
  });

export const updateExpense = (businessId: string, userId: string, id: string, d: ExpenseInput) =>
  db.$transaction(async (tx) => {
    await checkRefs(tx, businessId, d);
    const r = await tx.expense.updateMany({ where: { id, businessId }, data: data(d) });
    if (r.count === 0) throw new InventoryError("That expense no longer exists.");
    await tx.auditLog.create({ data: { businessId, actorId: userId, action: "expense.updated", entityType: "Expense", entityId: id, metadata: { category: d.category, amount: d.amount } } });
  });

export const deleteExpense = (businessId: string, userId: string, id: string) =>
  db.$transaction(async (tx) => {
    const e = await tx.expense.findFirst({ where: { id, businessId }, select: { id: true, category: true, amount: true, description: true } });
    if (!e) throw new InventoryError("That expense no longer exists.");
    await tx.expense.delete({ where: { id } });
    await tx.auditLog.create({ data: { businessId, actorId: userId, action: "expense.deleted", entityType: "Expense", entityId: id, metadata: { category: e.category, amount: e.amount.toString(), description: e.description } } });
  });
