"use server";
import { getTenant } from "@/server/auth/context";
import { sendMessage } from "@/server/services/messages";

export async function sendMessageAction(slug: string, input: unknown) {
  const { ctx, user, business } = await getTenant(slug);
  return sendMessage(ctx, user, business.name, input);
}
