"use server";
import { revalidatePath } from "next/cache";
import { getTenant } from "@/server/auth/context";
import * as directory from "@/server/services/directory";

/** Thin server actions for the list pages. Each resolves the signed-in member for this business, then calls the service. */
const refresh = (slug: string, page: string) => revalidatePath(`/${slug}/${page}`);

export async function saveCustomerAction(slug: string, id: string | null, input: unknown) {
  const { ctx } = await getTenant(slug);
  const r = await directory.saveCustomer(ctx, id, input);
  if (r.ok) refresh(slug, "customers");
  return r;
}
export async function deleteCustomerAction(slug: string, id: string) {
  const { ctx } = await getTenant(slug);
  const r = await directory.removeCustomer(ctx, id);
  if (r.ok) refresh(slug, "customers");
  return r;
}

export async function saveSupplierAction(slug: string, id: string | null, input: unknown) {
  const { ctx } = await getTenant(slug);
  const r = await directory.saveSupplier(ctx, id, input);
  if (r.ok) refresh(slug, "suppliers");
  return r;
}
export async function toggleSupplierAction(slug: string, id: string, isActive: boolean) {
  const { ctx } = await getTenant(slug);
  const r = await directory.toggleSupplier(ctx, id, isActive);
  if (r.ok) refresh(slug, "suppliers");
  return r;
}

export async function saveCategoryAction(slug: string, id: string | null, input: unknown) {
  const { ctx } = await getTenant(slug);
  const r = await directory.saveCategory(ctx, id, input);
  if (r.ok) { refresh(slug, "categories"); refresh(slug, "inventory"); }
  return r;
}
export async function deleteCategoryAction(slug: string, id: string) {
  const { ctx } = await getTenant(slug);
  const r = await directory.removeCategory(ctx, id);
  if (r.ok) { refresh(slug, "categories"); refresh(slug, "inventory"); }
  return r;
}

export async function saveExpenseAction(slug: string, id: string | null, input: unknown) {
  const { ctx } = await getTenant(slug);
  const r = await directory.saveExpense(ctx, id, input);
  if (r.ok) { refresh(slug, "expenses"); refresh(slug, "overview"); }
  return r;
}
export async function deleteExpenseAction(slug: string, id: string) {
  const { ctx } = await getTenant(slug);
  const r = await directory.removeExpense(ctx, id);
  if (r.ok) { refresh(slug, "expenses"); refresh(slug, "overview"); }
  return r;
}

export async function markNotificationReadAction(slug: string, id: string) {
  const { ctx } = await getTenant(slug);
  const r = await directory.readNotification(ctx, id);
  if (r.ok) refresh(slug, "notifications");
  return r;
}
export async function markAllNotificationsReadAction(slug: string) {
  const { ctx } = await getTenant(slug);
  const r = await directory.readAllNotifications(ctx);
  if (r.ok) refresh(slug, "notifications");
  return r;
}
