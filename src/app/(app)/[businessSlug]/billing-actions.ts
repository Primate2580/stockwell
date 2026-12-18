"use server";
import { revalidatePath } from "next/cache";
import { getTenantAnyState } from "@/server/auth/context";
import { completeSimulatedPayment, startCheckout } from "@/server/services/billing";

export async function checkoutAction(slug: string, input: unknown) {
  const { ctx, user } = await getTenantAnyState(slug);
  return startCheckout(ctx, user, slug, input);
}

export async function simulatePaymentAction(slug: string, reference: string) {
  const { ctx } = await getTenantAnyState(slug);
  const result = await completeSimulatedPayment(ctx, reference);
  if (result.ok) revalidatePath(`/${slug}`, "layout");
  return result;
}
