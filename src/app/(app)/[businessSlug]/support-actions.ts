"use server";
import { revalidatePath } from "next/cache";
import { getTenantAnyState } from "@/server/auth/context";
import { createTicket, replyToTicket } from "@/server/services/support";

// Customer service stays reachable when a subscription has lapsed: that is when people need it.
export async function createTicketAction(slug: string, input: unknown) {
  const { ctx, user } = await getTenantAnyState(slug);
  const result = await createTicket(ctx, user, input);
  if (result.ok) revalidatePath(`/${slug}/support`);
  return result;
}

export async function replyTicketAction(slug: string, input: unknown) {
  const { ctx, user } = await getTenantAnyState(slug);
  const result = await replyToTicket(ctx, user, input);
  if (result.ok) revalidatePath(`/${slug}/support`, "layout");
  return result;
}
