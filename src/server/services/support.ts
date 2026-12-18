import "server-only";
import { z } from "zod";
import { env } from "@/lib/env";
import { db } from "@/lib/db";
import { getEmailProvider } from "@/server/adapters";
import { assertCan, type TenantContext } from "@/server/auth/permissions";
import { rateLimit } from "@/server/security/rate-limit";
import { fail, type ActionResult } from "./result";
import { run } from "./run";

const body = z.string().trim().min(2, "Write your message").max(4000, "Keep it under 4,000 characters");
const newTicket = z.object({ subject: z.string().trim().min(3, "Add a short subject").max(120), body });
const reply = z.object({ ticketId: z.string().min(1).max(40), body });

export async function listTickets(ctx: TenantContext) {
  assertCan(ctx, "support.use");
  return db.supportTicket.findMany({ where: { businessId: ctx.businessId }, orderBy: { updatedAt: "desc" }, take: 50 });
}

export async function getTicket(ctx: TenantContext, id: string) {
  assertCan(ctx, "support.use");
  return db.supportTicket.findFirst({ where: { id, businessId: ctx.businessId }, include: { messages: { orderBy: { createdAt: "asc" } } } });
}

type Author = { firstName: string; lastName: string };

export async function createTicket(ctx: TenantContext, author: Author, input: unknown): Promise<ActionResult<{ id: string }>> {
  return run<{ id: string }>(async () => {
    assertCan(ctx, "support.use");
    const parsed = newTicket.safeParse(input);
    if (!parsed.success) return fail(parsed.error.issues[0]!.message);
    if (!rateLimit(`ticket:${ctx.businessId}`, { limit: 10, windowMs: 3_600_000 }).ok) return fail("Too many new requests. Reply on an existing one.");
    const ticket = await db.supportTicket.create({
      data: {
        businessId: ctx.businessId, createdById: ctx.userId, subject: parsed.data.subject,
        messages: { create: { authorId: ctx.userId, authorName: `${author.firstName} ${author.lastName}`, body: parsed.data.body } },
      },
    });
    await tellStaff(parsed.data.subject, ticket.id);
    return { ok: true as const, id: ticket.id };
  });
}

export async function replyToTicket(ctx: TenantContext, author: Author, input: unknown): Promise<ActionResult> {
  return run<object>(async () => {
    assertCan(ctx, "support.use");
    const parsed = reply.safeParse(input);
    if (!parsed.success) return fail(parsed.error.issues[0]!.message);
    const ticket = await db.supportTicket.findFirst({ where: { id: parsed.data.ticketId, businessId: ctx.businessId } });
    if (!ticket) return fail("Request not found.");
    if (!rateLimit(`ticketreply:${ctx.businessId}`, { limit: 40, windowMs: 3_600_000 }).ok) return fail("Please wait a little before sending more.");
    await db.$transaction([
      db.supportMessage.create({ data: { ticketId: ticket.id, businessId: ctx.businessId, authorId: ctx.userId, authorName: `${author.firstName} ${author.lastName}`, body: parsed.data.body } }),
      db.supportTicket.update({ where: { id: ticket.id }, data: { status: "OPEN" } }),
    ]);
    await tellStaff(ticket.subject, ticket.id);
    return { ok: true };
  });
}

async function tellStaff(subject: string, ticketId: string) {
  const staff = await db.user.findMany({ where: { platformRole: { not: null } }, select: { email: true }, take: 10 });
  const mailer = getEmailProvider();
  await Promise.allSettled(staff.map((s) => mailer.send({ to: s.email, kind: "SUPPORT", subject: `Customer service: ${subject}`, body: `A customer is waiting for a reply.\n\n${env().APP_URL}/admin/support/${ticketId}` })));
}
