"use server";
import { revalidatePath } from "next/cache";
import { getTenant } from "@/server/auth/context";
import * as pos from "@/server/services/pos";

/** Thin server actions: resolve the signed-in member for this business, then call the service. */
export async function chargeSaleAction(slug: string, input: unknown) {
  const { ctx } = await getTenant(slug);
  const result = await pos.chargeSale(ctx, input);
  revalidatePath(`/${slug}/inventory`);
  revalidatePath(`/${slug}/overview`);
  return result;
}

export async function findCustomersAction(slug: string, query: string) {
  const { ctx } = await getTenant(slug);
  try {
    return await pos.findCustomers(ctx, query);
  } catch {
    return [];
  }
}

export async function addCustomerAction(slug: string, input: unknown) {
  const { ctx } = await getTenant(slug);
  return pos.addCustomer(ctx, input);
}

export async function getOrderAction(slug: string, orderId: string) {
  const { ctx } = await getTenant(slug);
  return pos.getOrderView(ctx, orderId);
}

export async function refundSaleAction(slug: string, input: unknown) {
  const { ctx } = await getTenant(slug);
  const result = await pos.refundSale(ctx, input);
  if (result.ok) {
    revalidatePath(`/${slug}/pos`);
    revalidatePath(`/${slug}/inventory`);
    revalidatePath(`/${slug}/overview`);
  }
  return result;
}

export async function emailReceiptAction(slug: string, input: unknown) {
  const { ctx } = await getTenant(slug);
  return pos.emailReceipt(ctx, input);
}
