import "server-only";
import { isUniqueViolation } from "@/lib/db-errors";
import { unexpectedMessage } from "@/lib/describe-error";
import { PAGE_SIZE, marginPct, readImportTable, stockState, toCsv, type InventoryQuery, type StockState } from "@/lib/inventory";
import { parseCsv } from "@/lib/csv";
import { sniffImage } from "@/lib/image";
import { toMinor, type Minor } from "@/lib/money";
import type { StockMovementType } from "@/generated/prisma/enums";
import { getStorageProvider } from "@/server/adapters";
import { AccessError, assertBranch, assertCan, can, type TenantContext } from "@/server/auth/permissions";
import { dashboardRepository } from "@/server/repositories/dashboard";
import * as repo from "@/server/repositories/inventory";
import { InventoryError } from "@/server/repositories/inventory";
import { adjustmentSchema, importSchema, productSchema, transferSchema } from "@/server/validation/inventory";
import { zodFieldErrors } from "@/server/validation/errors";
import { fail, type ActionResult } from "./result";

const minor = (v: unknown): Minor => toMinor(String(v ?? "0"));

/** Turns expected failures into messages for the form; anything else is logged and shown generically. */
async function run<T extends object>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof AccessError) return fail("You do not have permission to do that.");
    if (e instanceof InventoryError) return fail(e.message);
    if (isUniqueViolation(e, "sku")) return fail("That SKU is already used by another product.", { fieldErrors: { "variants.0.sku": "SKU already in use" } });
    if (isUniqueViolation(e, "barcode")) return fail("That barcode is already used by another product.");
    console.error("inventory action failed", e);
    return fail(unexpectedMessage(e));
  }
}

/* ───────────── page data ───────────── */

export type CatalogRow = {
  id: string; productId: string; name: string; detail: string; imageUrl: string | null; sku: string; barcode: string | null;
  category: string | null; supplier: string | null; cost: Minor; sell: Minor; margin: number | null; qty: number; min: number; state: StockState;
};
export type MovementView = { id: string; at: string; type: StockMovementType; delta: number; after: number; reason: string | null; product: string; sku: string; branch: string; by: string | null };
export type TransferView = { id: string; reference: string; status: string; at: string; from: string; to: string; items: number; units: number; by: string | null };

export type InventoryPageData = {
  query: InventoryQuery;
  currency: string;
  branches: { id: string; name: string }[];
  selectedBranch: string | null;
  categories: { id: string; name: string }[];
  suppliers: { id: string; name: string }[];
  kpis: { cost: Minor; retail: Minor; skus: number; categories: number; low: number; out: number };
  catalog: { rows: CatalogRow[]; total: number } | null;
  history: { rows: MovementView[]; total: number } | null;
  transfers: { rows: TransferView[]; total: number } | null;
  perms: { manage: boolean; adjust: boolean; transfer: boolean; import: boolean };
};

async function resolveScope(ctx: TenantContext, requested: string) {
  const branches = await dashboardRepository.branches(ctx.businessId, ctx.branchIds);
  const selected = requested && branches.some((b) => b.id === requested) ? requested : null;
  return { branches, selected, scope: { businessId: ctx.businessId, branchIds: selected ? [selected] : ctx.branchIds } };
}

export async function getInventoryPage(ctx: TenantContext, business: { currency: string }, query: InventoryQuery): Promise<InventoryPageData> {
  assertCan(ctx, "products.view");
  const { branches, selected, scope } = await resolveScope(ctx, query.branch);

  const [val, low, skus, [categories, suppliers]] = await Promise.all([
    repo.valuation(scope),
    dashboardRepository.lowStockCount(scope),
    dashboardRepository.skuCount(ctx.businessId),
    repo.pickLists(ctx.businessId),
  ]);

  const [catalog, history, transfers] = await Promise.all([
    query.tab === "catalog" ? repo.listVariants(scope, query) : null,
    query.tab === "history" ? repo.listMovements(scope, query) : null,
    query.tab === "transfers" ? repo.listTransfers(scope, query.page) : null,
  ]);

  return {
    query, currency: business.currency, branches, selectedBranch: selected, categories, suppliers,
    kpis: { cost: minor(val.cost), retail: minor(val.retail), skus, categories: val.categories, low, out: val.out },
    catalog: catalog && { total: catalog.total, rows: catalog.rows.map(toCatalogRow) },
    history: history && {
      total: history.total,
      rows: history.rows.map((m) => ({
        id: m.id, at: m.createdAt.toISOString(), type: m.type, delta: m.quantityDelta, after: m.quantityAfter, reason: m.reason,
        product: m.variantName && m.variantName !== "Default" ? `${m.productName} \u2014 ${m.variantName}` : m.productName, sku: m.sku, branch: m.branchName, by: m.userName,
      })),
    },
    transfers: transfers && {
      total: transfers.total,
      rows: transfers.rows.map((t) => ({ id: t.id, reference: t.reference, status: t.status, at: t.createdAt.toISOString(), from: t.fromName, to: t.toName, items: t.itemCount, units: t.units, by: t.userName })),
    },
    perms: { manage: can(ctx, "products.manage"), adjust: can(ctx, "inventory.adjust"), transfer: can(ctx, "inventory.transfer"), import: can(ctx, "inventory.import") },
  };
}

function toCatalogRow(r: repo.VariantRow): CatalogRow {
  const cost = minor(r.costPrice), sell = minor(r.sellingPrice);
  const parts = (r.description ?? "").split(" \u00b7 ").map((x) => x.trim().toLowerCase());
  const showVariant = r.variantName !== "Default" && !parts.includes(r.variantName.trim().toLowerCase());
  const detail = [r.description, showVariant ? r.variantName : null].filter(Boolean).join(" \u00b7 ");
  return {
    id: r.id, productId: r.productId, name: r.productName, detail, imageUrl: r.imageUrl, sku: r.sku, barcode: r.barcode,
    category: r.categoryName, supplier: r.supplierName, cost, sell, margin: marginPct(cost, sell), qty: r.qty, min: r.minStock, state: stockState(r.qty, r.minStock),
  };
}

/* ───────────── product form ───────────── */

export type ProductFormValues = {
  name: string; description: string; category: string; supplierId: string; taxable: boolean; branchId: string; imageUrl: string | null;
  variants: { id: string; name: string; sku: string; barcode: string; costPrice: string; sellingPrice: string; minStock: string; openingStock: string }[];
};

export async function getProductForEdit(ctx: TenantContext, productId: string): Promise<ActionResult<{ product: ProductFormValues }>> {
  return run<{ product: ProductFormValues }>(async () => {
    assertCan(ctx, "products.manage");
    const p = await repo.getProduct(ctx.businessId, productId);
    if (!p) return fail("That product no longer exists.");
    return {
      ok: true as const,
      product: {
        name: p.name, description: p.description ?? "", category: p.category?.name ?? "", supplierId: p.supplierId ?? "", taxable: p.taxable, branchId: "", imageUrl: p.imageUrl,
        variants: p.variants.map((v) => ({ id: v.id, name: v.name, sku: v.sku, barcode: v.barcode ?? "", costPrice: v.costPrice.toString(), sellingPrice: v.sellingPrice.toString(), minStock: String(v.minStock), openingStock: "" })),
      },
    };
  });
}

export async function saveProduct(ctx: TenantContext, productId: string | null, input: unknown): Promise<ActionResult<{ productId: string }>> {
  return run<{ productId: string }>(async () => {
    assertCan(ctx, "products.manage");
    const parsed = productSchema.safeParse(input);
    if (!parsed.success) return fail("Please check the highlighted fields.", { fieldErrors: zodFieldErrors(parsed.error) });
    const p = parsed.data;
    if (!productId && p.branchId) assertBranch(ctx, p.branchId);
    const id = productId ? await repo.updateProduct(ctx.businessId, ctx.userId, productId, p) : await repo.createProduct(ctx.businessId, ctx.userId, p);
    return { ok: true as const, productId: id };
  });
}

export async function deleteProduct(ctx: TenantContext, productId: string): Promise<ActionResult> {
  return run(async () => {
    assertCan(ctx, "products.manage");
    await repo.archiveProduct(ctx.businessId, ctx.userId, productId);
    return { ok: true as const };
  });
}

/* ───────────── image ───────────── */

const MAX_IMAGE = 2 * 1024 * 1024;
const IMAGE_TYPES = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" } as const;

export async function uploadProductImage(ctx: TenantContext, productId: string, bytes: Uint8Array): Promise<ActionResult<{ url: string }>> {
  return run<{ url: string }>(async () => {
    assertCan(ctx, "products.manage");
    if (bytes.length === 0) return fail("Choose an image file.");
    if (bytes.length > MAX_IMAGE) return fail("That image is larger than 2 MB.");
    const type = sniffImage(bytes);
    if (!type) return fail("Use a PNG, JPG or WebP image.");
    if (!(await repo.productExists(ctx.businessId, productId))) return fail("That product no longer exists.");
    const key = `${ctx.businessId}/products/${productId}-${Date.now().toString(36)}.${type.ext}`;
    const { url } = await getStorageProvider().put(key, bytes, IMAGE_TYPES[type.ext]);
    await repo.setProductImage(ctx.businessId, productId, url);
    return { ok: true as const, url };
  });
}

/* ───────────── stock ───────────── */

export async function adjustStockLevel(ctx: TenantContext, input: unknown): Promise<ActionResult<{ before: number; after: number }>> {
  return run<{ before: number; after: number }>(async () => {
    assertCan(ctx, "inventory.adjust");
    const parsed = adjustmentSchema.safeParse(input);
    if (!parsed.success) return fail("Please check the highlighted fields.", { fieldErrors: zodFieldErrors(parsed.error) });
    const a = parsed.data;
    assertBranch(ctx, a.branchId);
    const type: StockMovementType = a.reason;
    const reasonText = { PURCHASE: "Stock received", RETURN: "Customer return", ADJUSTMENT: "Stock count correction", DAMAGE: "Damaged or expired" }[a.reason];
    const result = await repo.adjustStock(ctx.businessId, ctx.userId, {
      variantId: a.variantId, branchId: a.branchId, type,
      ...(a.mode === "SET" ? { setTo: a.quantity } : { delta: a.mode === "ADD" ? a.quantity : -a.quantity }),
      reason: a.note ? `${reasonText}: ${a.note}` : reasonText,
    });
    return { ok: true as const, before: result.before, after: result.after };
  });
}

export async function transferStock(ctx: TenantContext, input: unknown): Promise<ActionResult<{ reference: string }>> {
  return run<{ reference: string }>(async () => {
    assertCan(ctx, "inventory.transfer");
    const parsed = transferSchema.safeParse(input);
    if (!parsed.success) return fail("Please check the highlighted fields.", { fieldErrors: zodFieldErrors(parsed.error) });
    const t = parsed.data;
    assertBranch(ctx, t.fromBranchId);
    assertBranch(ctx, t.toBranchId);
    return { ok: true as const, reference: await repo.createTransfer(ctx.businessId, ctx.userId, t) };
  });
}

export async function findVariants(ctx: TenantContext, branchId: string, q: string) {
  assertCan(ctx, "products.view");
  const text = q.trim();
  if (text.length < 2 || text.length > 60) return [];
  if (branchId) assertBranch(ctx, branchId);
  return repo.lookupVariants({ businessId: ctx.businessId, branchIds: ctx.branchIds }, text, branchId);
}

/* ───────────── CSV import / export ───────────── */

export type ImportSummary = { creatable: number; created: number; issues: { row: number; message: string }[] };

export async function importCatalog(ctx: TenantContext, input: unknown): Promise<ActionResult<ImportSummary>> {
  return run<ImportSummary>(async () => {
    assertCan(ctx, "inventory.import");
    const parsed = importSchema.safeParse(input);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Choose a CSV file.");
    const { csv, branchId, dryRun } = parsed.data;

    const read = readImportTable(parseCsv(csv));
    if (read.fatal) return fail(read.fatal);
    const codes = await repo.existingCodes(ctx.businessId, read.rows.map((r) => r.sku), read.rows.map((r) => r.barcode).filter((b): b is string => !!b));
    const issues = [...read.issues];
    // row 0 = not tied to a line number (the product is identified by its SKU in the message)
    const rows = read.rows.filter((r) => {
      if (codes.skus.has(r.sku.toLowerCase())) { issues.push({ row: 0, message: `SKU ${r.sku} already exists, skipped` }); return false; }
      if (r.barcode && codes.barcodes.has(r.barcode)) { issues.push({ row: 0, message: `Barcode ${r.barcode} (SKU ${r.sku}) already exists, skipped` }); return false; }
      return true;
    });
    issues.sort((a, b) => a.row - b.row);
    if (rows.length === 0) return fail(`No new products to import.${issues[0] ? ` ${issues[0].row ? `Row ${issues[0].row}: ` : ""}${issues[0].message}.` : ""}`);
    if (dryRun) return { ok: true as const, creatable: rows.length, created: 0, issues };

    if (rows.some((r) => r.stock > 0)) {
      if (!branchId) return fail("Choose the branch that holds the opening stock.");
      assertBranch(ctx, branchId);
    }
    const created = await repo.importProducts(ctx.businessId, ctx.userId, branchId, rows);
    return { ok: true as const, creatable: rows.length, created, issues };
  });
}

export async function exportCatalogCsv(ctx: TenantContext, query: InventoryQuery): Promise<string> {
  assertCan(ctx, "products.view");
  const { scope } = await resolveScope(ctx, query.branch);
  const { rows } = await repo.listVariants(scope, query, { all: true });
  const major = (m: Minor) => (m / 100).toFixed(2);
  const statusLabel = { in: "In stock", low: "Low stock", out: "Out of stock" } as const;
  return toCsv([
    ["Product", "Variant", "SKU", "Barcode", "Category", "Supplier", "Cost price", "Selling price", "Margin %", "Stock", "Minimum stock", "Status"],
    ...rows.map((r) => {
      const c = toCatalogRow(r);
      return [c.name, r.variantName, c.sku, c.barcode, c.category, c.supplier, major(c.cost), major(c.sell), c.margin === null ? "" : c.margin.toFixed(1), c.qty, c.min, statusLabel[c.state]];
    }),
  ]);
}

export { PAGE_SIZE };
