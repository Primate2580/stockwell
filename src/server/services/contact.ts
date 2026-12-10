import "server-only";
import { contactRepository } from "@/server/repositories/contact";
import { contactRequestSchema } from "@/server/validation/contact";

export type ContactResult =
  | { ok: true }
  | { ok: false; reason: "invalid"; fieldErrors: Record<string, string> }
  | { ok: false; reason: "rate_limited" }
  | { ok: false; reason: "error" };

const HOUR = 3_600_000;
const MAX_PER_EMAIL_PER_HOUR = 3;
const MAX_PER_IP_PER_HOUR = 10;

/**
 * Saves a demo/contact request. This only stores the request; no email is sent, and the
 * response says so. Bots that fill the hidden honeypot field get a silent "success".
 */
export async function submitContactRequest(input: unknown, meta: { ipAddress: string | null; userAgent: string | null }): Promise<ContactResult> {
  const parsed = contactRequestSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0] ?? "form")] ??= issue.message;
    // A filled honeypot is a bot: pretend it worked and store nothing.
    if (fieldErrors.website !== undefined) return { ok: true };
    return { ok: false, reason: "invalid", fieldErrors };
  }
  const data = parsed.data;

  try {
    const since = new Date(Date.now() - HOUR);
    const [byEmail, byIp] = await Promise.all([
      contactRepository.countSince(since, { email: data.email }),
      meta.ipAddress ? contactRepository.countSince(since, { ipAddress: meta.ipAddress }) : Promise.resolve(0),
    ]);
    if (byEmail >= MAX_PER_EMAIL_PER_HOUR || byIp >= MAX_PER_IP_PER_HOUR) return { ok: false, reason: "rate_limited" };

    await contactRepository.create({
      fullName: data.fullName,
      email: data.email,
      businessInfo: data.businessInfo,
      message: data.message ? data.message : null,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent?.slice(0, 300) ?? null,
    });
    return { ok: true };
  } catch (error) {
    console.error("submitContactRequest failed", error);
    return { ok: false, reason: "error" };
  }
}
