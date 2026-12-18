"use server";
import { revalidatePath } from "next/cache";
import { getTenant } from "@/server/auth/context";
import { addPaper, movePaper, updatePaperSettings } from "@/server/services/press";

export async function addPaperAction(slug: string, input: unknown) {
  const { ctx } = await getTenant(slug);
  const result = await addPaper(ctx, input);
  if (result.ok) revalidatePath(`/${slug}`, "layout");
  return result;
}

export async function movePaperAction(slug: string, input: unknown) {
  const { ctx } = await getTenant(slug);
  const result = await movePaper(ctx, input);
  if (result.ok) revalidatePath(`/${slug}`, "layout");
  return result;
}

export async function updatePaperAction(slug: string, input: unknown) {
  const { ctx } = await getTenant(slug);
  const result = await updatePaperSettings(ctx, input);
  if (result.ok) revalidatePath(`/${slug}`, "layout");
  return result;
}
