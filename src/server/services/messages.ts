import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { getEmailProvider } from "@/server/adapters";
import { assertCan, type TenantContext } from "@/server/auth/permissions";
import { rateLimit } from "@/server/security/rate-limit";
import { fail, type ActionResult } from "./result";
import { run } from "./run";

export const MAX_RECIPIENTS = 100;

const schema = z
  .object({
    audience: z.enum(["one", "customers", "staff"]),
    to: z.string().trim().toLowerCase().max(254).default(""),
    subject: z.string().trim().min(2, "Add a subject").max(150),
    body: z.string().trim().min(2, "Write your message").max(5000),
  })
  .refine((v) => v.audience !== "one" || z.string().email().safeParse(v.to).success, "Enter a valid email address");

export async function getMessagesPage(ctx: TenantContext) {
  assertCan(ctx, "messages.send");
  const [customers, staff, history] = await Promise.all([
    db.customer.count({ where: { businessId: ctx.businessId, email: { not: null } } }),
    db.membership.count({ where: { businessId: ctx.businessId, status: "ACTIVE", userId: { not: ctx.userId } } }),
    db.auditLog.findMany({ where: { businessId: ctx.businessId, action: "message.sent" }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  return { customers, staff, history: history.map((h) => ({ id: h.id, createdAt: h.createdAt, ...(h.metadata as { subject: string; sent: number; failed: number }) })) };
}

export async function sendMessage(ctx: TenantContext, sender: { email: string }, businessName: string, input: unknown): Promise<ActionResult<{ sent: number; failed: number }>> {
  return run<{ sent: number; failed: number }>(async () => {
    assertCan(ctx, "messages.send");
    const parsed = schema.safeParse(input);
    if (!parsed.success) return fail(parsed.error.issues[0]!.message);
    const d = parsed.data;
    // A cap, because mail providers suspend accounts that send in bulk.
    if (!rateLimit(`message:${ctx.businessId}`, { limit: d.audience === "one" ? 30 : 3, windowMs: 3_600_000 }).ok) return fail("Sending limit reached. Try again in an hour.");
    const recipients =
      d.audience === "one"
        ? [d.to]
        : d.audience === "staff"
          ? (await db.membership.findMany({ where: { businessId: ctx.businessId, status: "ACTIVE", userId: { not: ctx.userId } }, take: MAX_RECIPIENTS, select: { user: { select: { email: true } } } })).map((m) => m.user.email)
          : (await db.customer.findMany({ where: { businessId: ctx.businessId, email: { not: null } }, orderBy: { createdAt: "desc" }, take: MAX_RECIPIENTS, select: { email: true } })).map((c) => c.email!);
    if (!recipients.length) return fail("There is nobody with an email address in that group.");

    const mailer = getEmailProvider();
    if (mailer.key === "simulated") return fail("Email is switched off on this server. Set EMAIL_PROVIDER in .env.");
    let sent = 0;
    // One message each, so recipients never see each other's addresses.
    for (const to of recipients) {
      try {
        await mailer.send({ businessId: ctx.businessId, to, replyTo: sender.email, kind: "MESSAGE", subject: d.subject, body: `${d.body}\n\n— ${businessName}` });
        sent++;
      } catch (error) {
        console.error("message failed", error);
        if (sent === 0) break; // the mail settings are probably wrong; do not hammer them
      }
    }
    if (sent === 0) return fail("Nothing was sent. Check the email settings on the server.");
    const failed = recipients.length - sent;
    await db.auditLog.create({ data: { businessId: ctx.businessId, actorId: ctx.userId, action: "message.sent", entityType: "Message", metadata: { subject: d.subject, sent, failed } } });
    return { ok: true as const, sent, failed };
  });
}
