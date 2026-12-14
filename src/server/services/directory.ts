import "server-only";
import { toMinor, type Minor } from "@/lib/money";
import { assertBranch, assertCan, type TenantContext } from "@/server/auth/permissions";
import { dashboardRepository } from "@/server/repositories/dashboard";
import * as dir from "@/server/repositories/directory";
import * as exp from "@/server/repositories/expenses";
import { categorySchema, customerSchema, entityIdSchema, expenseSchema, supplierSchema, type CustomerQuery, type ExpenseQuery, type NotificationQuery, type SupplierQuery } from "@/server/validation/directory";
import { zodFieldErrors } from "@/server/validation/errors";
import { fail } from "./result";
import { run } from "./run";

const minor = (v: unknown): Minor => toMinor(String(v ?? "0"));
const invalid = (e: import("zod").ZodError) => fail("Please check the highlighted fields.", { fieldErrors: zodFieldErrors(e) });
const badId = () => fail("That record could not be found.");

/* ───────────── customers ───────────── */

export type CustomerView = { id: string; name: string; phone: string | null; email: string | null; city: string | null; notes: string | null; orders: number; spent: Minor; lastOrderAt: string | null; since: string };

export async function getCustomers(ctx: TenantContext, q: CustomerQuery) {
  assertCan(ctx, "customers.view");
  const { rows, total } = await dir.listCustomers(ctx.businessId, q);
  const items: CustomerView[] = rows.map((r) => ({ id: r.id, name: r.name, phone: r.phone, email: r.email, city: r.city, notes: r.notes, orders: r.orders, spent: minor(r.spent), lastOrderAt: r.lastOrderAt?.toISOString() ?? null, since: r.createdAt.toISOString() }));
  return { rows: items, total };
}

export const saveCustomer = (ctx: TenantContext, id: string | null, input: unknown) =>
  run<object>(async () => {
    assertCan(ctx, "customers.manage");
    const parsed = customerSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    if (id) await dir.updateCustomer(ctx.businessId, ctx.userId, id, parsed.data);
    else await dir.createCustomer(ctx.businessId, ctx.userId, parsed.data);
    return { ok: true as const };
  });

export const removeCustomer = (ctx: TenantContext, id: unknown) =>
  run<object>(async () => {
    assertCan(ctx, "customers.manage");
    const parsed = entityIdSchema.safeParse(id);
    if (!parsed.success) return badId();
    await dir.deleteCustomer(ctx.businessId, ctx.userId, parsed.data);
    return { ok: true as const };
  });

/* ───────────── suppliers ───────────── */

export async function getSuppliers(ctx: TenantContext, q: SupplierQuery) {
  assertCan(ctx, "suppliers.manage");
  return dir.listSuppliers(ctx.businessId, q);
}

export const saveSupplier = (ctx: TenantContext, id: string | null, input: unknown) =>
  run<object>(async () => {
    assertCan(ctx, "suppliers.manage");
    const parsed = supplierSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    if (id) await dir.updateSupplier(ctx.businessId, ctx.userId, id, parsed.data);
    else await dir.createSupplier(ctx.businessId, ctx.userId, parsed.data);
    return { ok: true as const };
  });

export const toggleSupplier = (ctx: TenantContext, id: unknown, isActive: boolean) =>
  run<object>(async () => {
    assertCan(ctx, "suppliers.manage");
    const parsed = entityIdSchema.safeParse(id);
    if (!parsed.success) return badId();
    await dir.setSupplierActive(ctx.businessId, ctx.userId, parsed.data, isActive);
    return { ok: true as const };
  });

/* ───────────── categories ───────────── */

export async function getCategories(ctx: TenantContext) {
  assertCan(ctx, "products.view");
  return dir.listCategories(ctx.businessId);
}

export const saveCategory = (ctx: TenantContext, id: string | null, input: unknown) =>
  run<object>(async () => {
    assertCan(ctx, "products.manage");
    const parsed = categorySchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    if (id) await dir.renameCategory(ctx.businessId, ctx.userId, id, parsed.data);
    else await dir.createCategory(ctx.businessId, ctx.userId, parsed.data);
    return { ok: true as const };
  });

export const removeCategory = (ctx: TenantContext, id: unknown) =>
  run<object>(async () => {
    assertCan(ctx, "products.manage");
    const parsed = entityIdSchema.safeParse(id);
    if (!parsed.success) return badId();
    await dir.deleteCategory(ctx.businessId, ctx.userId, parsed.data);
    return { ok: true as const };
  });

/* ───────────── expenses ───────────── */

export type ExpenseView = { id: string; category: string; description: string; amount: Minor; method: string | null; date: string; branchId: string | null; branch: string | null; supplierId: string | null; supplier: string | null; by: string | null };

export async function getExpenses(ctx: TenantContext, q: ExpenseQuery) {
  assertCan(ctx, "expenses.manage");
  const branchId = q.branch && (!ctx.branchIds || ctx.branchIds.includes(q.branch)) ? q.branch : "";
  const query = { ...q, branch: branchId };
  const [{ rows, total, sum, categories }, branches, suppliers] = await Promise.all([
    exp.listExpenses(ctx.businessId, ctx.branchIds, query),
    dashboardRepository.branches(ctx.businessId, ctx.branchIds),
    dir.listSuppliers(ctx.businessId, { q: "", page: 1, status: "active" }).then((r) => r.rows.map((s) => ({ id: s.id, name: s.name }))),
  ]);
  const items: ExpenseView[] = rows.map((r) => ({
    id: r.id, category: r.category, description: r.description, amount: minor(r.amount), method: r.paymentMethod, date: r.incurredOn.toISOString().slice(0, 10),
    branchId: r.branchId, branch: r.branchName, supplierId: r.supplierId, supplier: r.supplierName, by: r.createdBy,
  }));
  return { rows: items, total, sum: minor(sum), categories, branches, suppliers, selectedBranch: branchId };
}

export const saveExpense = (ctx: TenantContext, id: string | null, input: unknown) =>
  run<object>(async () => {
    assertCan(ctx, "expenses.manage");
    const parsed = expenseSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    if (parsed.data.branchId) assertBranch(ctx, parsed.data.branchId);
    if (id) await exp.updateExpense(ctx.businessId, ctx.userId, id, parsed.data);
    else await exp.createExpense(ctx.businessId, ctx.userId, parsed.data);
    return { ok: true as const };
  });

export const removeExpense = (ctx: TenantContext, id: unknown) =>
  run<object>(async () => {
    assertCan(ctx, "expenses.manage");
    const parsed = entityIdSchema.safeParse(id);
    if (!parsed.success) return badId();
    await exp.deleteExpense(ctx.businessId, ctx.userId, parsed.data);
    return { ok: true as const };
  });

/* ───────────── notifications ───────────── */

export type NotificationView = { id: string; type: string; title: string; body: string | null; read: boolean; at: string };

export async function getNotifications(ctx: TenantContext, q: NotificationQuery) {
  const { rows, total, unread } = await dir.listNotifications(ctx.businessId, ctx.userId, q.page, q.filter === "unread");
  const items: NotificationView[] = rows.map((n) => ({ id: n.id, type: n.type, title: n.title, body: n.body, read: n.readAt !== null, at: n.createdAt.toISOString() }));
  return { rows: items, total, unread };
}

export const readNotification = (ctx: TenantContext, id: unknown) =>
  run<object>(async () => {
    const parsed = entityIdSchema.safeParse(id);
    if (!parsed.success) return badId();
    await dir.markNotificationRead(ctx.businessId, ctx.userId, parsed.data);
    return { ok: true as const };
  });

export const readAllNotifications = (ctx: TenantContext) =>
  run<object>(async () => {
    await dir.markAllNotificationsRead(ctx.businessId, ctx.userId);
    return { ok: true as const };
  });
