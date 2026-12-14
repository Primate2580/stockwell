"use server";
import { revalidatePath } from "next/cache";
import { getTenant } from "@/server/auth/context";
import { fail } from "@/server/services/result";
import * as inventory from "@/server/services/inventory";

/**
 * Thin server actions. Each one resolves the signed-in member for the business in the URL on the
 * server (404 if they do not belong), then calls the service, which checks the permission itself.
 */
const refresh = (slug: string) => revalidatePath(`/${slug}/inventory`);

export async function saveProductAction(slug: string, productId: string | null, input: unknown) {
  const { ctx } = await getTenant(slug);
  const result = await inventory.saveProduct(ctx, productId, input);
  if (result.ok) refresh(slug);
  return result;
}

export async function getProductAction(slug: string, productId: string) {
  const { ctx } = await getTenant(slug);
  return inventory.getProductForEdit(ctx, productId);
}

export async function deleteProductAction(slug: string, productId: string) {
  const { ctx } = await getTenant(slug);
  const result = await inventory.deleteProduct(ctx, productId);
  if (result.ok) refresh(slug);
  return result;
}

export async function uploadProductImageAction(slug: string, productId: string, formData: FormData) {
  const { ctx } = await getTenant(slug);
  const file = formData.get("image");
  if (!(file instanceof File)) return fail("Choose an image file.");
  const result = await inventory.uploadProductImage(ctx, productId, new Uint8Array(await file.arrayBuffer()));
  if (result.ok) refresh(slug);
  return result;
}

export async function adjustStockAction(slug: string, input: unknown) {
  const { ctx } = await getTenant(slug);
  const result = await inventory.adjustStockLevel(ctx, input);
  if (result.ok) refresh(slug);
  return result;
}

export async function transferStockAction(slug: string, input: unknown) {
  const { ctx } = await getTenant(slug);
  const result = await inventory.transferStock(ctx, input);
  if (result.ok) refresh(slug);
  return result;
}

export async function findVariantsAction(slug: string, branchId: string, query: string) {
  const { ctx } = await getTenant(slug);
  try {
    return await inventory.findVariants(ctx, branchId, query);
  } catch {
    return [];
  }
}

export async function importCatalogAction(slug: string, input: unknown) {
  const { ctx } = await getTenant(slug);
  const result = await inventory.importCatalog(ctx, input);
  if (result.ok && result.created > 0) refresh(slug);
  return result;
}
