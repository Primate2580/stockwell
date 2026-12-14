import "server-only";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { isUniqueViolation } from "@/lib/db-errors";
import type { BranchFormInput } from "@/server/validation/admin";
import { InventoryError } from "./inventory";

type Dec = Prisma.Decimal | string | number;
export type BranchAdminRow = {
  id: string; name: string; code: string; city: string | null; state: string | null; address: string | null; phone: string | null;
  isHeadquarters: boolean; isActive: boolean; units: number; stockValue: Dec; sales: Dec; staff: number;
};

export const listBranchesAdmin = (businessId: string, salesFrom: Date) =>
  db.$queryRaw<BranchAdminRow[]>`
    SELECT b.id, b.name, b.code, b.city, b.state, b.address, b.phone, b."isHeadquarters", b."isActive",
      (SELECT COALESCE(SUM(sl.quantity), 0)::int FROM stock_levels sl WHERE sl."branchId" = b.id AND sl."businessId" = b."businessId") AS units,
      (SELECT COALESCE(SUM(sl.quantity * pv."costPrice"), 0) FROM stock_levels sl
         JOIN product_variants pv ON pv.id = sl."variantId" AND pv."businessId" = sl."businessId"
         WHERE sl."branchId" = b.id AND sl."businessId" = b."businessId" AND sl.quantity > 0) AS "stockValue",
      (SELECT COALESCE(SUM(o.total), 0) FROM orders o
         WHERE o."branchId" = b.id AND o."businessId" = b."businessId" AND o.status IN ('COMPLETED', 'PARTIALLY_REFUNDED') AND o."createdAt" >= ${salesFrom}) AS sales,
      (SELECT COUNT(*)::int FROM memberships m
         WHERE m."businessId" = b."businessId" AND m.status = 'ACTIVE'
           AND (NOT EXISTS (SELECT 1 FROM membership_branches mb WHERE mb."membershipId" = m.id)
                OR EXISTS (SELECT 1 FROM membership_branches mb WHERE mb."membershipId" = m.id AND mb."branchId" = b.id))) AS staff
    FROM branches b WHERE b."businessId" = ${businessId}
    ORDER BY b."isHeadquarters" DESC, b.name ASC`;

const blank = (v: string) => (v === "" ? null : v);

export const createBranch = async (businessId: string, userId: string, d: BranchFormInput) => {
  try {
    await db.$transaction(async (tx) => {
      const b = await tx.branch.create({ data: { businessId, name: d.name, code: d.code, city: blank(d.city), state: blank(d.state), address: blank(d.address), phone: blank(d.phone) }, select: { id: true } });
      await tx.auditLog.create({ data: { businessId, actorId: userId, action: "branch.created", entityType: "Branch", entityId: b.id, metadata: { name: d.name } } });
    });
  } catch (e) {
    if (isUniqueViolation(e, "code")) throw new InventoryError(`The code ${d.code} is already used by another branch.`);
    throw e;
  }
};

export const updateBranch = async (businessId: string, userId: string, id: string, d: BranchFormInput) => {
  try {
    await db.$transaction(async (tx) => {
      const r = await tx.branch.updateMany({ where: { id, businessId }, data: { name: d.name, code: d.code, city: blank(d.city), state: blank(d.state), address: blank(d.address), phone: blank(d.phone) } });
      if (r.count === 0) throw new InventoryError("That branch no longer exists.");
      await tx.auditLog.create({ data: { businessId, actorId: userId, action: "branch.updated", entityType: "Branch", entityId: id } });
    });
  } catch (e) {
    if (isUniqueViolation(e, "code")) throw new InventoryError(`The code ${d.code} is already used by another branch.`);
    throw e;
  }
};

/** A branch that still holds stock, or the last open branch, cannot be closed. The headquarters stays open. */
export const setBranchActive = (businessId: string, userId: string, id: string, active: boolean) =>
  db.$transaction(async (tx) => {
    const b = await tx.branch.findFirst({ where: { id, businessId }, select: { id: true, name: true, isHeadquarters: true } });
    if (!b) throw new InventoryError("That branch no longer exists.");
    if (!active) {
      if (b.isHeadquarters) throw new InventoryError("The headquarters branch cannot be deactivated.");
      const others = await tx.branch.count({ where: { businessId, isActive: true, id: { not: id } } });
      if (others === 0) throw new InventoryError("You need at least one active branch.");
      const stock = await tx.stockLevel.aggregate({ where: { businessId, branchId: id }, _sum: { quantity: true } });
      if ((stock._sum.quantity ?? 0) > 0) throw new InventoryError(`${b.name} still holds ${stock._sum.quantity} units. Transfer the stock to another branch first.`);
    }
    await tx.branch.update({ where: { id }, data: { isActive: active }, select: { id: true } });
    await tx.auditLog.create({ data: { businessId, actorId: userId, action: active ? "branch.reactivated" : "branch.deactivated", entityType: "Branch", entityId: id } });
  });
