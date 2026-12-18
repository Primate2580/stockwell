"use server";
import { revalidatePath } from "next/cache";
import { answerTicket, manageBusiness, setTeamRole } from "@/server/services/platform";

// Each service function checks the caller's platform role itself.
async function then<T extends { ok: boolean }>(result: Promise<T>) {
  const r = await result;
  if (r.ok) revalidatePath("/admin", "layout");
  return r;
}
export async function manageBusinessAction(input: unknown) { return then(manageBusiness(input)); }
export async function answerTicketAction(input: unknown) { return then(answerTicket(input)); }
export async function setTeamRoleAction(input: unknown) { return then(setTeamRole(input)); }
