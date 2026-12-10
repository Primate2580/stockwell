"use server";
import { headers } from "next/headers";
import { submitContactRequest, type ContactResult } from "@/server/services/contact";

/** Server action behind the "Talk with our team" form. */
export async function sendContactRequest(input: unknown): Promise<ContactResult> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return submitContactRequest(input, {
    ipAddress: forwarded || h.get("x-real-ip") || null,
    userAgent: h.get("user-agent"),
  });
}
