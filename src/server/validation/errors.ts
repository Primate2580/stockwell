import type { ZodError } from "zod";

/** Flattens a ZodError to { "products.0.sku": "message" }, keeping the first message per field. */
export function zodFieldErrors(error: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length ? issue.path.join(".") : "form";
    out[key] ??= issue.message;
  }
  return out;
}
