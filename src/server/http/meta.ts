import "server-only";
import { headers } from "next/headers";

export type RequestMeta = { ipAddress: string | null; userAgent: string | null };

/** Client address and browser, for rate limiting and the session record. Call from actions or route handlers. */
export async function requestMeta(): Promise<RequestMeta> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return {
    ipAddress: forwarded || h.get("x-real-ip") || null,
    userAgent: h.get("user-agent")?.slice(0, 300) ?? null,
  };
}
