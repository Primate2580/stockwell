import "server-only";
import { isUniqueViolation } from "@/lib/db-errors";
import { unexpectedMessage } from "@/lib/describe-error";
import { AccessError } from "@/server/auth/permissions";
import { InventoryError } from "@/server/repositories/inventory";
import { fail, type ActionResult } from "./result";

/**
 * Wraps a service action so expected problems become messages for the form, and anything
 * unexpected is logged and shown generically. Pass the result type explicitly: `run<{ id: string }>(...)`.
 */
export async function run<T extends object = object>(fn: () => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof AccessError) return fail("You do not have permission to do that.");
    if (e instanceof InventoryError) return fail(e.message);
    if (isUniqueViolation(e)) return fail("That already exists. Refresh and check before trying again.");
    console.error("action failed", e);
    return fail(unexpectedMessage(e));
  }
}
