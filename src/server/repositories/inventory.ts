import "server-only";
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import type { StockMovementType } from "@/generated/prisma/enums";
import { PAGE_SIZE, escapeLike, type InventoryQuery } from "@/lib/inventory";
import { slugify } from "@/lib/slug";

/** Thrown inside a transaction to roll it back with a message that is safe to show the user. */
export class InventoryError extends Error {}

type Tx = Prisma.TransactionClient;
type Dec = Prisma.Decimal | string | number;
export type InvScope = { businessId: string; branchIds: string[] | null };

/* ───────────── list ───────────── */

export type VariantRow = {
  id: string; productId: string; productName: string; variantName: string; description: string | null; imageUrl: string | null;
  sku: string; barcode: string | null; costPrice: Dec; sellingPrice: Dec; minStock: number; qty: number;
  categoryName: string | null; supplierName: string | null;
};

const ORDER: Record<InventoryQuery["sort"], Prisma.Sql> = {
  default: Prisma.sql`p.name ASC, pv.name ASC`,
  name: Prisma.sql`p.name ASC, pv.name ASC`,
  stock_asc: Prisma.sql`COALESCE(l.qty, 0) ASC, p.name ASC`,
  stock_desc: Prisma.sql`COALESCE(l.qty, 0) DESC, p.name ASC`,
  price_asc: Prisma.sql`pv."sellingPrice" ASC, p.name ASC`,
  price_desc: Prisma.sql`pv."sellingPrice" DESC, p.name ASC`,
  margin_desc: Prisma.sql`((pv."sellingPrice" - pv."costPrice") / NULLIF(pv."sellingPrice", 0)) DESC NULLS LAST, p.name ASC`,
};

function catalogFrom(s: InvScope, q: InventoryQuery) {
  const branch = s.branchIds ? Prisma.sql`AND sl."branchId" IN (${Prisma.join(s.branchIds)})` : Prisma.empty;
  const qty = Prisma.sql`COALESCE(l.qty, 0)`;
  const conds: Prisma.Sql[] = [];
  if (q.q) {
    const like = `%${escapeLike(q.q)}%`;
    conds.push(Prisma.sql`(p.name ILIKE ${like} OR pv.name ILIKE ${like} OR pv.sku ILIKE ${like} OR pv.barcode ILIKE ${like} OR s.name ILIKE ${like})`);
  }
  if (q.category) conds.push(Prisma.sql`p."categoryId" = ${q.category}`);
  if (q.stock === "out") conds.push(Prisma.sql`${qty} = 0`);
  else if (q.stock === "low") conds.push(Prisma.sql`${qty} > 0 AND pv."minStock" > 0 AND ${qty} < pv."minStock"`);
  else if (q.stock === "in") conds.push(Prisma.sql`${qty} > 0 AND (pv."minStock" = 0 OR ${qty} >= pv."minStock")`);
  else if (q.stock === "attention") conds.push(Prisma.sql`(${qty} = 0 OR (pv."minStock" > 0 AND ${qty} < pv."minStock"))`);
  const where = conds.length ? Prisma.sql`AND ${Prisma.join(conds, " AND ")}` : Prisma.empty;
  return Prisma.sql`
    FROM product_variants pv
    JOIN products p ON p.id = pv."productId" AND p."businessId" = pv."businessId"
    LEFT JOIN (
      SELECT sl."variantId" AS id, SUM(sl.quantity)::int AS qty FROM stock_levels sl
      WHERE sl."businessId" = ${s.businessId} ${branch} GROUP BY sl."variantId"
    ) l ON l.id = pv.id
    LEFT JOIN categories c ON c.id = p."categoryId" AND c."businessId" = p."businessId"
    LEFT JOIN suppliers s ON s.id = p."supplierId" AND s."businessId" = p."businessId"
    WHERE pv."businessId" = ${s.businessId} AND pv."isActive" AND p."archivedAt" IS NULL ${where}`;
}

const SELECT_ROW = Prisma.sql`
  SELECT pv.id, pv."productId", p.name AS "productName", pv.name AS "variantName", p.description, p."imageUrl",
         pv.sku, pv.barcode, pv."costPrice", pv."sellingPrice", pv."minStock", COALESCE(l.qty, 0)::int AS qty,
         c.name AS "categoryName", s.name AS "supplierName"`;

export async function listVariants(s: InvScope, q: InventoryQuery, opts: { all?: boolean } = {}) {
  const from = catalogFrom(s, q);
  const limit = opts.all ? 5000 : PAGE_SIZE;
  const offset = opts.all ? 0 : (q.page - 1) * PAGE_SIZE;
  const [rows, count] = await Promise.all([
    db.$queryRaw<VariantRow[]>`${SELECT_ROW} ${from} ORDER BY ${ORDER[q.sort]} LIMIT ${limit} OFFSET ${offset}`,
    db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n ${from}`,
  ]);
  return { rows, total: Number(count[0]!.n) };
}

/* ───────────── KPIs and pick-lists ───────────── */

export async function valuation(s: InvScope): Promise<{ cost: Dec; retail: Dec; categories: number; out: number }> {
  const branch = s.branchIds ? Prisma.sql`AND sl."branchId" IN (${Prisma.join(s.branchIds)})` : Prisma.empty;
  const [v, c, o] = await Promise.all([
    db.$queryRaw<{ cost: Dec; retail: Dec }[]>`
      SELECT COALESCE(SUM(sl.quantity * pv."costPrice"), 0) AS cost, COALESCE(SUM(sl.quantity * pv."sellingPrice"), 0) AS retail
      FROM stock_levels sl JOIN product_variants pv ON pv.id = sl."variantId" AND pv."businessId" = sl."businessId"
      WHERE sl."businessId" = ${s.businessId} AND sl.quantity > 0 ${branch}`,
    db.$queryRaw<{ n: bigint }[]>`
      SELECT COUNT(DISTINCT p."categoryId") AS n FROM products p
      WHERE p."businessId" = ${s.businessId} AND p."archivedAt" IS NULL AND p."isActive" AND p."categoryId" IS NOT NULL`,
    db.$queryRaw<{ n: bigint }[]>`
      SELECT COUNT(*) AS n FROM (
        SELECT pv.id FROM product_variants pv
        JOIN products p ON p.id = pv."productId" AND p."businessId" = pv."businessId"
        LEFT JOIN stock_levels sl ON sl."variantId" = pv.id AND sl."businessId" = pv."businessId" ${branch}
        WHERE pv."businessId" = ${s.businessId} AND pv."isActive" AND p."isActive" AND p."trackStock" AND p."archivedAt" IS NULL
        GROUP BY pv.id HAVING COALESCE(SUM(sl.quantity), 0) = 0
      ) z`,
  ]);
  return { cost: v[0]!.cost, retail: v[0]!.retail, categories: Number(c[0]!.n), out: Number(o[0]!.n) };
}

export const pickLists = (businessId: string) =>
  Promise.all([
    db.category.findMany({ where: { businessId }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.supplier.findMany({ where: { businessId, isActive: true }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

export const lookupVariants = (s: InvScope, q: string, branchId: string) => {
  const like = `%${escapeLike(q)}%`;
  return db.$queryRaw<{ id: string; label: string; sku: string; qty: number }[]>`
    SELECT pv.id, CASE WHEN pv.name = 'Default' THEN p.name ELSE p.name || ' — ' || pv.name END AS label, pv.sku,
           COALESCE(sl.quantity, 0)::int AS qty
    FROM product_variants pv
    JOIN products p ON p.id = pv."productId" AND p."businessId" = pv."businessId"
    LEFT JOIN stock_levels sl ON sl."variantId" = pv.id AND sl."branchId" = ${branchId} AND sl."businessId" = pv."businessId"
    WHERE pv."businessId" = ${s.businessId} AND pv."isActive" AND p."archivedAt" IS NULL
      AND (p.name ILIKE ${like} OR pv.name ILIKE ${like} OR pv.sku ILIKE ${like} OR pv.barcode ILIKE ${like})
    ORDER BY p.name ASC, pv.name ASC LIMIT 8`;
};

/* ───────────── history and transfers ───────────── */

export type MovementRow = {
  id: string; createdAt: Date; type: StockMovementType; quantityDelta: number; quantityAfter: number; reason: string | null;
  productName: string; variantName: string; sku: string; branchName: string; userName: string | null;
};

export async function listMovements(s: InvScope, q: InventoryQuery) {
  const branch = s.branchIds ? Prisma.sql`AND m."branchId" IN (${Prisma.join(s.branchIds)})` : Prisma.empty;
  const dir = q.move === "in" ? Prisma.sql`AND m."quantityDelta" > 0` : q.move === "out" ? Prisma.sql`AND m."quantityDelta" < 0` : Prisma.empty;
  const like = `%${escapeLike(q.q)}%`;
  const search = q.q ? Prisma.sql`AND (p.name ILIKE ${like} OR pv.sku ILIKE ${like})` : Prisma.empty;
  const from = Prisma.sql`
    FROM stock_movements m
    JOIN product_variants pv ON pv.id = m."variantId" AND pv."businessId" = m."businessId"
    JOIN products p ON p.id = pv."productId" AND p."businessId" = pv."businessId"
    JOIN branches b ON b.id = m."branchId" AND b."businessId" = m."businessId"
    LEFT JOIN users u ON u.id = m."createdById"
    WHERE m."businessId" = ${s.businessId} ${branch} ${dir} ${search}`;
  const offset = (q.page - 1) * PAGE_SIZE;
  const [rows, count] = await Promise.all([
    db.$queryRaw<MovementRow[]>`
      SELECT m.id, m."createdAt", m.type, m."quantityDelta", m."quantityAfter", m.reason, p.name AS "productName",
             pv.name AS "variantName", pv.sku, b.name AS "branchName", NULLIF(TRIM(u."firstName" || ' ' || u."lastName"), '') AS "userName"
      ${from} ORDER BY m."createdAt" DESC, m.id DESC LIMIT ${PAGE_SIZE} OFFSET ${offset}`,
    db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n ${from}`,
  ]);
  return { rows, total: Number(count[0]!.n) };
}

export type TransferRow = {
  id: string; reference: string; status: string; createdAt: Date; fromName: string; toName: string; itemCount: number; units: number; userName: string | null;
};

export async function listTransfers(s: InvScope, page: number) {
  const access = s.branchIds ? Prisma.sql`AND (t."fromBranchId" IN (${Prisma.join(s.branchIds)}) OR t."toBranchId" IN (${Prisma.join(s.branchIds)}))` : Prisma.empty;
  const offset = (page - 1) * PAGE_SIZE;
  const [rows, count] = await Promise.all([
    db.$queryRaw<TransferRow[]>`
      SELECT t.id, t.reference, t.status::text AS status, t."createdAt", fb.name AS "fromName", tb.name AS "toName",
             (SELECT COUNT(*) FROM stock_transfer_items i WHERE i."transferId" = t.id)::int AS "itemCount",
             (SELECT COALESCE(SUM(i.quantity), 0) FROM stock_transfer_items i WHERE i."transferId" = t.id)::int AS units,
             NULLIF(TRIM(u."firstName" || ' ' || u."lastName"), '') AS "userName"
      FROM stock_transfers t
      JOIN branches fb ON fb.id = t."fromBranchId" AND fb."businessId" = t."businessId"
      JOIN branches tb ON tb.id = t."toBranchId" AND tb."businessId" = t."businessId"
      LEFT JOIN users u ON u.id = t."createdById"
      WHERE t."businessId" = ${s.businessId} ${access}
      ORDER BY t."createdAt" DESC LIMIT ${PAGE_SIZE} OFFSET ${offset}`,
    db.$queryRaw<{ n: bigint }[]>`SELECT COUNT(*) AS n FROM stock_transfers t WHERE t."businessId" = ${s.businessId} ${access}`,
  ]);
  return { rows, total: Number(count[0]!.n) };
}

/* ───────────── product detail ───────────── */

export const getProduct = (businessId: string, id: string) =>
  db.product.findFirst({
    where: { id, businessId, archivedAt: null },
    select: {
      id: true, name: true, description: true, imageUrl: true, taxable: true, supplierId: true,
      category: { select: { name: true } },
      variants: { where: { isActive: true }, orderBy: [{ isDefault: "desc" }, { name: "asc" }], select: { id: true, name: true, sku: true, barcode: true, costPrice: true, sellingPrice: true, minStock: true } },
    },
  });

/* ───────────── writes ───────────── */

async function assertBranchOwned(tx: Tx, businessId: string, branchId: string) {
  if (!(await tx.branch.findFirst({ where: { id: branchId, businessId }, select: { id: true } }))) throw new InventoryError("That branch was not found.");
}

async function categoryId(tx: Tx, businessId: string, name: string): Promise<string | null> {
  const clean = name.trim();
  if (!clean) return null;
  const slug = slugify(clean, "category");
  const found = await tx.category.upsert({ where: { businessId_slug: { businessId, slug } }, create: { businessId, name: clean, slug }, update: {}, select: { id: true } });
  return found.id;
}

async function assertSupplierOwned(tx: Tx, businessId: string, supplierId: string) {
  if (supplierId && !(await tx.supplier.findFirst({ where: { id: supplierId, businessId }, select: { id: true } }))) throw new InventoryError("That supplier was not found.");
}

type StockChange = {
  businessId: string; branchId: string; variantId: string; type: StockMovementType; userId: string;
  delta?: number; setTo?: number; reason?: string | null; refType?: string; refId?: string; unitCost?: string | null;
};

/**
 * The only place stock quantity changes. Locks the stock row, refuses to go below zero, then writes
 * the new level and an append-only ledger entry together (callers run this inside a transaction).
 */
export async function applyStockChange(tx: Tx, a: StockChange): Promise<{ before: number; after: number; delta: number }> {
  const key = { branchId_variantId: { branchId: a.branchId, variantId: a.variantId } };
  await tx.stockLevel.upsert({ where: key, create: { businessId: a.businessId, branchId: a.branchId, variantId: a.variantId, quantity: 0 }, update: {} });
  const locked = await tx.$queryRaw<{ quantity: number }[]>`
    SELECT quantity FROM stock_levels WHERE "branchId" = ${a.branchId} AND "variantId" = ${a.variantId} AND "businessId" = ${a.businessId} FOR UPDATE`;
  const before = locked[0]!.quantity;
  const after = a.setTo !== undefined ? a.setTo : before + (a.delta ?? 0);
  if (after < 0) throw new InventoryError(`Not enough stock. Only ${before} on hand at that branch.`);
  const delta = after - before;
  if (delta === 0) return { before, after, delta };
  await tx.stockLevel.update({ where: key, data: { quantity: after } });
  await tx.stockMovement.create({
    data: {
      businessId: a.businessId, branchId: a.branchId, variantId: a.variantId, type: a.type, quantityDelta: delta, quantityAfter: after,
      unitCost: a.unitCost ?? null, reason: a.reason ?? null, referenceType: a.refType ?? null, referenceId: a.refId ?? null, createdById: a.userId,
    },
  });
  return { before, after, delta };
}

export type NewVariant = { id?: string; name: string; sku: string; barcode: string; costPrice: string; sellingPrice: string; minStock: number; openingStock: number };
export type ProductWrite = { name: string; description: string; category: string; supplierId: string; taxable: boolean; branchId: string; variants: NewVariant[] };

export const createProduct = (businessId: string, userId: string, p: ProductWrite) =>
  db.$transaction(async (tx) => {
    await assertSupplierOwned(tx, businessId, p.supplierId);
    if (p.branchId) await assertBranchOwned(tx, businessId, p.branchId);
    const product = await tx.product.create({
      data: { businessId, name: p.name, description: p.description || null, categoryId: await categoryId(tx, businessId, p.category), supplierId: p.supplierId || null, taxable: p.taxable },
      select: { id: true },
    });
    for (const [i, v] of p.variants.entries()) {
      const variant = await tx.productVariant.create({
        data: { businessId, productId: product.id, name: v.name, sku: v.sku, barcode: v.barcode || null, costPrice: v.costPrice, sellingPrice: v.sellingPrice, minStock: v.minStock, isDefault: i === 0 },
        select: { id: true },
      });
      if (v.openingStock > 0) {
        await applyStockChange(tx, { businessId, branchId: p.branchId, variantId: variant.id, type: "OPENING", delta: v.openingStock, reason: "Opening stock", unitCost: v.costPrice, userId });
      }
    }
    await tx.auditLog.create({ data: { businessId, actorId: userId, action: "product.created", entityType: "Product", entityId: product.id, metadata: { name: p.name, variants: p.variants.length } } });
    return product.id;
  });

export const updateProduct = (businessId: string, userId: string, productId: string, p: ProductWrite) =>
  db.$transaction(async (tx) => {
    const existing = await tx.product.findFirst({ where: { id: productId, businessId, archivedAt: null }, select: { id: true, variants: { where: { isActive: true }, select: { id: true } } } });
    if (!existing) throw new InventoryError("That product no longer exists.");
    await assertSupplierOwned(tx, businessId, p.supplierId);
    await tx.product.update({
      where: { id: productId },
      data: { name: p.name, description: p.description || null, categoryId: await categoryId(tx, businessId, p.category), supplierId: p.supplierId || null, taxable: p.taxable },
      select: { id: true },
    });
    const owned = new Set(existing.variants.map((v) => v.id));
    const keep = new Set<string>();
    for (const v of p.variants) {
      const data = { name: v.name, sku: v.sku, barcode: v.barcode || null, costPrice: v.costPrice, sellingPrice: v.sellingPrice, minStock: v.minStock };
      if (v.id) {
        if (!owned.has(v.id)) throw new InventoryError("A variant does not belong to this product.");
        await tx.productVariant.update({ where: { id: v.id }, data, select: { id: true } });
        keep.add(v.id);
      } else {
        const created = await tx.productVariant.create({ data: { ...data, businessId, productId }, select: { id: true } });
        keep.add(created.id);
      }
    }
    // Variants taken off the form are retired, not deleted: past sales and stock history still point at them.
    const retire = [...owned].filter((id) => !keep.has(id));
    if (retire.length) await tx.productVariant.updateMany({ where: { id: { in: retire }, businessId }, data: { isActive: false } });
    await tx.auditLog.create({ data: { businessId, actorId: userId, action: "product.updated", entityType: "Product", entityId: productId, metadata: { name: p.name } } });
    return productId;
  });

export const archiveProduct = (businessId: string, userId: string, productId: string) =>
  db.$transaction(async (tx) => {
    const product = await tx.product.findFirst({ where: { id: productId, businessId, archivedAt: null }, select: { id: true, name: true } });
    if (!product) throw new InventoryError("That product no longer exists.");
    await tx.product.update({ where: { id: productId }, data: { archivedAt: new Date(), isActive: false }, select: { id: true } });
    await tx.productVariant.updateMany({ where: { productId, businessId }, data: { isActive: false } });
    await tx.auditLog.create({ data: { businessId, actorId: userId, action: "product.archived", entityType: "Product", entityId: productId, metadata: { name: product.name } } });
  });

export const setProductImage = async (businessId: string, productId: string, url: string) => {
  const r = await db.product.updateMany({ where: { id: productId, businessId }, data: { imageUrl: url } });
  if (r.count === 0) throw new InventoryError("That product no longer exists.");
};

export const productExists = (businessId: string, productId: string) => db.product.findFirst({ where: { id: productId, businessId }, select: { id: true } });

export const adjustStock = (
  businessId: string, userId: string,
  a: { variantId: string; branchId: string; type: StockMovementType; delta?: number; setTo?: number; reason: string | null },
) =>
  db.$transaction(async (tx) => {
    await assertBranchOwned(tx, businessId, a.branchId);
    const variant = await tx.productVariant.findFirst({ where: { id: a.variantId, businessId, isActive: true }, select: { id: true, costPrice: true } });
    if (!variant) throw new InventoryError("That product was not found.");
    const result = await applyStockChange(tx, { businessId, userId, ...a, refType: "ADJUSTMENT", unitCost: variant.costPrice.toString() });
    if (result.delta === 0) throw new InventoryError("Stock already equals that number. Nothing to change.");
    await tx.auditLog.create({ data: { businessId, actorId: userId, action: "stock.adjusted", entityType: "ProductVariant", entityId: a.variantId, metadata: { type: a.type, before: result.before, after: result.after, reason: a.reason } } });
    return result;
  });

export const createTransfer = (
  businessId: string, userId: string,
  t: { fromBranchId: string; toBranchId: string; note: string; items: { variantId: string; quantity: number }[] },
) =>
  db.$transaction(async (tx) => {
    await assertBranchOwned(tx, businessId, t.fromBranchId);
    await assertBranchOwned(tx, businessId, t.toBranchId);
    const found = await tx.productVariant.count({ where: { businessId, isActive: true, id: { in: t.items.map((i) => i.variantId) } } });
    if (found !== t.items.length) throw new InventoryError("One of the products was not found.");
    const seq = await tx.documentSequence.upsert({
      where: { businessId_key: { businessId, key: "transfer" } },
      create: { businessId, key: "transfer", value: 1 }, update: { value: { increment: 1 } }, select: { value: true },
    });
    const reference = `TRF-${String(seq.value).padStart(4, "0")}`;
    const transfer = await tx.stockTransfer.create({
      data: {
        businessId, reference, fromBranchId: t.fromBranchId, toBranchId: t.toBranchId, status: "COMPLETED", note: t.note || null,
        createdById: userId, completedAt: new Date(),
        items: { create: t.items.map((i) => ({ businessId, variantId: i.variantId, quantity: i.quantity })) },
      },
      select: { id: true },
    });
    for (const item of t.items) {
      const note = `Transfer ${reference}`;
      await applyStockChange(tx, { businessId, userId, branchId: t.fromBranchId, variantId: item.variantId, type: "TRANSFER_OUT", delta: -item.quantity, reason: note, refType: "TRANSFER", refId: transfer.id });
      await applyStockChange(tx, { businessId, userId, branchId: t.toBranchId, variantId: item.variantId, type: "TRANSFER_IN", delta: item.quantity, reason: note, refType: "TRANSFER", refId: transfer.id });
    }
    await tx.auditLog.create({ data: { businessId, actorId: userId, action: "stock.transferred", entityType: "StockTransfer", entityId: transfer.id, metadata: { reference, items: t.items.length } } });
    return reference;
  });

/* ───────────── import ───────────── */

export type ImportRowWrite = { name: string; sku: string; barcode: string | null; category: string | null; description: string | null; costPrice: string; sellingPrice: string; minStock: number; stock: number };

export async function existingCodes(businessId: string, skus: string[], barcodes: string[]) {
  const [bySku, byBarcode] = await Promise.all([
    db.productVariant.findMany({ where: { businessId, sku: { in: skus } }, select: { sku: true } }),
    barcodes.length ? db.productVariant.findMany({ where: { businessId, barcode: { in: barcodes } }, select: { barcode: true } }) : Promise.resolve([]),
  ]);
  return { skus: new Set(bySku.map((v) => v.sku.toLowerCase())), barcodes: new Set(byBarcode.map((v) => v.barcode ?? "")) };
}

export const importProducts = (businessId: string, userId: string, branchId: string, rows: ImportRowWrite[]) =>
  db.$transaction(async (tx) => {
    if (branchId) await assertBranchOwned(tx, businessId, branchId);
    for (const r of rows) {
      const product = await tx.product.create({
        data: { businessId, name: r.name, description: r.description, categoryId: await categoryId(tx, businessId, r.category ?? "") },
        select: { id: true },
      });
      const variant = await tx.productVariant.create({
        data: { businessId, productId: product.id, name: "Default", sku: r.sku, barcode: r.barcode, costPrice: r.costPrice, sellingPrice: r.sellingPrice, minStock: r.minStock, isDefault: true },
        select: { id: true },
      });
      if (r.stock > 0 && branchId) {
        await applyStockChange(tx, { businessId, userId, branchId, variantId: variant.id, type: "OPENING", delta: r.stock, reason: "Opening stock (CSV import)", unitCost: r.costPrice, refType: "IMPORT" });
      }
    }
    await tx.auditLog.create({ data: { businessId, actorId: userId, action: "products.imported", entityType: "Product", metadata: { count: rows.length } } });
    return rows.length;
  }, { timeout: 60_000 });
