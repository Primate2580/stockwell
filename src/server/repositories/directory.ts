import "server-only";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { PAGE_SIZE, escapeLike } from "@/lib/inventory";
import { slugify } from "@/lib/slug";
import type { CategoryInput, CustomerInput, CustomerQuery, SupplierInput, SupplierQuery } from "@/server/validation/directory";
import { InventoryError } from "./inventory";

type Dec = Prisma.Decimal | string | number;

/* ───────────── customers ───────────── */

export type CustomerRow = { id: string; name: string; phone: string | null; email: string | null; city: string | null; notes: string | null; createdAt: Date; orders: number; spent: Dec; lastOrderAt: Date | null };

export async function listCustomers(businessId: string, q: CustomerQuery) {
  const like = `%${escapeLike(q.q)}%`;
  const search = q.q ? Prisma.sql`AND (c.name ILIKE ${like} OR c.phone ILIKE ${like} OR c.email ILIKE ${like} OR c.city ILIKE ${like})` : Prisma.empty;
  const order = q.sort === "spent" ? Prisma.sql`spent DESC, c.name ASC` : q.sort === "recent" ? Prisma.sql`"lastOrderAt" DESC NULLS LAST, c.name ASC` : Prisma.sql`c.name ASC`;
  const offset = (q.page - 1) * PAGE_SIZE;
  const [rows, count] = await Promise.all([
    db.$queryRaw<CustomerRow[]>`
      SELECT c.id, c.name, c.phone, c.email, c.city, c.notes, c."createdAt",
             COUNT(o.id) FILTER (WHERE o.status IN ('COMPLETED', 'PARTIALLY_REFUNDED'))::int AS orders,
             COALESCE(SUM(o.total) FILTER (WHERE o.status IN ('COMPLETED', 'PARTIALLY_REFUNDED')), 0) AS spent,
             MAX(o."createdAt") AS "lastOrderAt"
      FROM customers c
      LEFT JOIN orders o ON o."customerId" = c.id AND o."businessId" = c."businessId"
      WHERE c."businessId" = ${businessId} ${search}
      GROUP BY c.id
      ORDER BY ${order} LIMIT ${PAGE_SIZE} OFFSET ${offset}`,
    db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n FROM customers c WHERE c."businessId" = ${businessId} ${search}`,
  ]);
  return { rows, total: Number(count[0]!.n) };
}

const blank = (v: string) => (v === "" ? null : v);

export const createCustomer = (businessId: string, userId: string, d: CustomerInput) =>
  db.$transaction(async (tx) => {
    const c = await tx.customer.create({ data: { businessId, name: d.name, phone: blank(d.phone), email: blank(d.email), city: blank(d.city), notes: blank(d.notes) }, select: { id: true } });
    await tx.auditLog.create({ data: { businessId, actorId: userId, action: "customer.created", entityType: "Customer", entityId: c.id, metadata: { name: d.name } } });
    return c.id;
  });

export const updateCustomer = (businessId: string, userId: string, id: string, d: CustomerInput) =>
  db.$transaction(async (tx) => {
    const r = await tx.customer.updateMany({ where: { id, businessId }, data: { name: d.name, phone: blank(d.phone), email: blank(d.email), city: blank(d.city), notes: blank(d.notes) } });
    if (r.count === 0) throw new InventoryError("That customer no longer exists.");
    await tx.auditLog.create({ data: { businessId, actorId: userId, action: "customer.updated", entityType: "Customer", entityId: id } });
  });

/** Customers with sales are kept (receipts and reports refer to them); only unused records are deleted. */
export const deleteCustomer = (businessId: string, userId: string, id: string) =>
  db.$transaction(async (tx) => {
    const c = await tx.customer.findFirst({ where: { id, businessId }, select: { id: true, name: true } });
    if (!c) throw new InventoryError("That customer no longer exists.");
    const orders = await tx.order.count({ where: { customerId: id, businessId } });
    if (orders > 0) throw new InventoryError(`${c.name} has ${orders} sale${orders === 1 ? "" : "s"} on record, so they cannot be deleted.`);
    await tx.customer.delete({ where: { id } });
    await tx.auditLog.create({ data: { businessId, actorId: userId, action: "customer.deleted", entityType: "Customer", entityId: id, metadata: { name: c.name } } });
  });

/* ───────────── suppliers ───────────── */

export type SupplierRow = { id: string; name: string; contactName: string | null; phone: string | null; email: string | null; address: string | null; notes: string | null; isActive: boolean; products: number };

export async function listSuppliers(businessId: string, q: SupplierQuery) {
  const like = `%${escapeLike(q.q)}%`;
  const search = q.q ? Prisma.sql`AND (s.name ILIKE ${like} OR s."contactName" ILIKE ${like} OR s.phone ILIKE ${like} OR s.email ILIKE ${like})` : Prisma.empty;
  const status = q.status === "active" ? Prisma.sql`AND s."isActive"` : q.status === "inactive" ? Prisma.sql`AND NOT s."isActive"` : Prisma.empty;
  const offset = (q.page - 1) * PAGE_SIZE;
  const [rows, count] = await Promise.all([
    db.$queryRaw<SupplierRow[]>`
      SELECT s.id, s.name, s."contactName", s.phone, s.email, s.address, s.notes, s."isActive",
             (SELECT COUNT(*) FROM products p WHERE p."supplierId" = s.id AND p."businessId" = s."businessId" AND p."archivedAt" IS NULL)::int AS products
      FROM suppliers s
      WHERE s."businessId" = ${businessId} ${search} ${status}
      ORDER BY s.name ASC LIMIT ${PAGE_SIZE} OFFSET ${offset}`,
    db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n FROM suppliers s WHERE s."businessId" = ${businessId} ${search} ${status}`,
  ]);
  return { rows, total: Number(count[0]!.n) };
}

export const createSupplier = (businessId: string, userId: string, d: SupplierInput) =>
  db.$transaction(async (tx) => {
    const s = await tx.supplier.create({
      data: { businessId, name: d.name, contactName: blank(d.contactName), phone: blank(d.phone), email: blank(d.email), address: blank(d.address), notes: blank(d.notes) },
      select: { id: true },
    });
    await tx.auditLog.create({ data: { businessId, actorId: userId, action: "supplier.created", entityType: "Supplier", entityId: s.id, metadata: { name: d.name } } });
    return s.id;
  });

export const updateSupplier = (businessId: string, userId: string, id: string, d: SupplierInput) =>
  db.$transaction(async (tx) => {
    const r = await tx.supplier.updateMany({
      where: { id, businessId },
      data: { name: d.name, contactName: blank(d.contactName), phone: blank(d.phone), email: blank(d.email), address: blank(d.address), notes: blank(d.notes) },
    });
    if (r.count === 0) throw new InventoryError("That supplier no longer exists.");
    await tx.auditLog.create({ data: { businessId, actorId: userId, action: "supplier.updated", entityType: "Supplier", entityId: id } });
  });

export const setSupplierActive = (businessId: string, userId: string, id: string, isActive: boolean) =>
  db.$transaction(async (tx) => {
    const r = await tx.supplier.updateMany({ where: { id, businessId }, data: { isActive } });
    if (r.count === 0) throw new InventoryError("That supplier no longer exists.");
    await tx.auditLog.create({ data: { businessId, actorId: userId, action: isActive ? "supplier.reactivated" : "supplier.deactivated", entityType: "Supplier", entityId: id } });
  });

/* ───────────── categories ───────────── */

export type CategoryRow = { id: string; name: string; products: number };

export const listCategories = (businessId: string) =>
  db.$queryRaw<CategoryRow[]>`
    SELECT c.id, c.name, COUNT(p.id) FILTER (WHERE p."archivedAt" IS NULL)::int AS products
    FROM categories c
    LEFT JOIN products p ON p."categoryId" = c.id AND p."businessId" = c."businessId"
    WHERE c."businessId" = ${businessId}
    GROUP BY c.id ORDER BY c.name ASC`;

export const createCategory = (businessId: string, userId: string, d: CategoryInput) =>
  db.$transaction(async (tx) => {
    const slug = slugify(d.name, "category");
    if (await tx.category.findUnique({ where: { businessId_slug: { businessId, slug } }, select: { id: true } })) throw new InventoryError("A category with that name already exists.");
    const c = await tx.category.create({ data: { businessId, name: d.name, slug }, select: { id: true } });
    await tx.auditLog.create({ data: { businessId, actorId: userId, action: "category.created", entityType: "Category", entityId: c.id, metadata: { name: d.name } } });
  });

export const renameCategory = (businessId: string, userId: string, id: string, d: CategoryInput) =>
  db.$transaction(async (tx) => {
    const slug = slugify(d.name, "category");
    const clash = await tx.category.findUnique({ where: { businessId_slug: { businessId, slug } }, select: { id: true } });
    if (clash && clash.id !== id) throw new InventoryError("A category with that name already exists.");
    const r = await tx.category.updateMany({ where: { id, businessId }, data: { name: d.name, slug } });
    if (r.count === 0) throw new InventoryError("That category no longer exists.");
    await tx.auditLog.create({ data: { businessId, actorId: userId, action: "category.renamed", entityType: "Category", entityId: id, metadata: { name: d.name } } });
  });

/** Only an empty category can be deleted, so no product is ever left without the group it was filed under. */
export const deleteCategory = (businessId: string, userId: string, id: string) =>
  db.$transaction(async (tx) => {
    const c = await tx.category.findFirst({ where: { id, businessId }, select: { id: true, name: true } });
    if (!c) throw new InventoryError("That category no longer exists.");
    const used = await tx.product.count({ where: { categoryId: id, businessId } });
    if (used > 0) throw new InventoryError(`${c.name} still has ${used} product${used === 1 ? "" : "s"}. Move or delete them first.`);
    await tx.category.delete({ where: { id } });
    await tx.auditLog.create({ data: { businessId, actorId: userId, action: "category.deleted", entityType: "Category", entityId: id, metadata: { name: c.name } } });
  });

/* ───────────── notifications ───────────── */

export type NotificationRow = { id: string; type: string; title: string; body: string | null; readAt: Date | null; createdAt: Date };

export async function listNotifications(businessId: string, userId: string, page: number, unreadOnly: boolean) {
  const where = { businessId, OR: [{ userId: null }, { userId }], ...(unreadOnly ? { readAt: null } : {}) };
  const [rows, total, unread] = await Promise.all([
    db.notification.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE, select: { id: true, type: true, title: true, body: true, readAt: true, createdAt: true } }),
    db.notification.count({ where }),
    db.notification.count({ where: { businessId, OR: [{ userId: null }, { userId }], readAt: null } }),
  ]);
  return { rows, total, unread };
}

export const markNotificationRead = (businessId: string, userId: string, id: string) =>
  db.notification.updateMany({ where: { id, businessId, readAt: null, OR: [{ userId: null }, { userId }] }, data: { readAt: new Date() } });

export const markAllNotificationsRead = (businessId: string, userId: string) =>
  db.notification.updateMany({ where: { businessId, readAt: null, OR: [{ userId: null }, { userId }] }, data: { readAt: new Date() } });
