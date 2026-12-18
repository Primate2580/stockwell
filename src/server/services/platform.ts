import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { subscriptionState } from "@/lib/subscription";
import { getEmailProvider } from "@/server/adapters";
import { requirePlatform } from "@/server/auth/platform";
import { fail, type ActionResult } from "./result";
import { run } from "./run";

/**
 * Everything here reads across ALL businesses, so every function starts with requirePlatform.
 * Nothing in the customer workspace may import from this file.
 */

const id = z.string().min(1).max(40);

export async function getPlatformOverview() {
  const me = await requirePlatform();
  const [businesses, presses, paid, trials, openTickets, revenue, units, reams, contacts] = await Promise.all([
    db.business.count(),
    db.business.count({ where: { businessType: "PRINTING_PRESS" } }),
    db.subscription.count({ where: { status: "ACTIVE", currentPeriodEnd: { gt: new Date() } } }),
    db.subscription.count({ where: { status: "TRIAL", currentPeriodEnd: { gt: new Date() } } }),
    db.supportTicket.count({ where: { status: "OPEN" } }),
    me.platformRole === "ADMIN" ? db.billingPayment.aggregate({ where: { status: "PAID", isSimulated: false }, _sum: { amount: true } }) : null,
    db.stockLevel.aggregate({ _sum: { quantity: true } }),
    db.paperStock.aggregate({ where: { isActive: true }, _sum: { reams: true } }),
    db.contactRequest.findMany({ orderBy: { createdAt: "desc" }, take: 10 }),
  ]);
  return { businesses, presses, paid, trials, openTickets, revenue: revenue ? (revenue._sum.amount?.toString() ?? "0") : null, units: units._sum.quantity ?? 0, reams: reams._sum.reams ?? 0, contacts };
}

export async function listBusinesses(q: string, kind: string) {
  await requirePlatform();
  const where: Prisma.BusinessWhereInput = {
    ...(q ? { name: { contains: q.slice(0, 80), mode: "insensitive" } } : {}),
    ...(kind === "press" ? { businessType: "PRINTING_PRESS" } : kind === "store" ? { businessType: { not: "PRINTING_PRESS" } } : {}),
  };
  const rows = await db.business.findMany({
    where, orderBy: { createdAt: "desc" }, take: 100,
    select: {
      id: true, name: true, businessType: true, createdAt: true, suspendedAt: true,
      subscription: { select: { plan: true, status: true, currentPeriodEnd: true } },
      memberships: { where: { role: "OWNER" }, take: 1, select: { user: { select: { email: true } } } },
      _count: { select: { branches: true } },
    },
  });
  return rows.map((b) => ({ ...b, access: subscriptionState(b.subscription?.currentPeriodEnd ?? null, b.suspendedAt) }));
}

/** One business's stock by outlet: products for a warehouse/store, reams for a press. */
export async function getBusinessDetail(businessId: string) {
  const me = await requirePlatform();
  const business = await db.business.findUnique({
    where: { id: businessId },
    include: {
      subscription: true,
      branches: { orderBy: { createdAt: "asc" } },
      memberships: { select: { role: true, status: true, user: { select: { firstName: true, lastName: true, email: true } } } },
    },
  });
  if (!business) return null;
  const [levels, papers] = await Promise.all([
    db.stockLevel.groupBy({ by: ["branchId"], where: { businessId }, _sum: { quantity: true }, _count: { _all: true } }),
    db.paperStock.findMany({ where: { businessId, isActive: true }, orderBy: [{ gsm: "asc" }, { size: "asc" }], include: { branch: { select: { name: true } } } }),
  ]);
  await db.auditLog.create({ data: { businessId, actorId: me.id, action: "platform.business_viewed", entityType: "Business", entityId: businessId } });
  return { business, levels, papers, isAdmin: me.platformRole === "ADMIN" };
}

const manageSchema = z.discriminatedUnion("intent", [
  z.object({ intent: z.literal("extend"), businessId: id, days: z.coerce.number().int().min(1).max(366), plan: z.enum(["SINGLE", "GROWTH", "UNLIMITED"]) }),
  z.object({ intent: z.literal("suspend"), businessId: id }),
  z.object({ intent: z.literal("restore"), businessId: id }),
]);

export async function manageBusiness(input: unknown): Promise<ActionResult> {
  const me = await requirePlatform("admin");
  return run<object>(async () => {
    const parsed = manageSchema.safeParse(input);
    if (!parsed.success) return fail("Check the figures.");
    const d = parsed.data;
    if (d.intent === "extend") {
      const current = await db.subscription.findUnique({ where: { businessId: d.businessId } });
      const from = current && current.currentPeriodEnd > new Date() ? current.currentPeriodEnd : new Date();
      const data = { plan: d.plan, status: "ACTIVE" as const, currentPeriodEnd: new Date(from.getTime() + d.days * 86_400_000) };
      await db.subscription.upsert({ where: { businessId: d.businessId }, create: { businessId: d.businessId, ...data }, update: data });
    } else {
      await db.business.update({ where: { id: d.businessId }, data: { suspendedAt: d.intent === "suspend" ? new Date() : null } });
    }
    await db.auditLog.create({ data: { businessId: d.businessId, actorId: me.id, action: `platform.${d.intent}`, entityType: "Business", entityId: d.businessId } });
    return { ok: true };
  });
}

export async function listAllTickets() {
  await requirePlatform();
  return db.supportTicket.findMany({ orderBy: [{ status: "asc" }, { updatedAt: "desc" }], take: 100, include: { business: { select: { name: true } } } });
}

export async function getAnyTicket(ticketId: string) {
  await requirePlatform();
  return db.supportTicket.findUnique({ where: { id: ticketId }, include: { business: { select: { id: true, name: true } }, messages: { orderBy: { createdAt: "asc" } } } });
}

const answerSchema = z.object({ ticketId: id, body: z.string().trim().min(2, "Write your reply").max(4000), intent: z.enum(["answer", "close"]).default("answer") });

export async function answerTicket(input: unknown): Promise<ActionResult> {
  const me = await requirePlatform();
  return run<object>(async () => {
    const parsed = answerSchema.safeParse(input);
    if (!parsed.success) return fail(parsed.error.issues[0]!.message);
    const d = parsed.data;
    const ticket = await db.supportTicket.findUnique({ where: { id: d.ticketId } });
    if (!ticket) return fail("Request not found.");
    await db.$transaction([
      db.supportMessage.create({ data: { ticketId: ticket.id, businessId: ticket.businessId, authorId: me.id, authorName: me.firstName, fromPlatform: true, body: d.body } }),
      db.supportTicket.update({ where: { id: ticket.id }, data: { status: d.intent === "close" ? "CLOSED" : "ANSWERED" } }),
    ]);
    const [creator, business] = await Promise.all([
      db.user.findUnique({ where: { id: ticket.createdById }, select: { email: true } }),
      db.business.findUnique({ where: { id: ticket.businessId }, select: { slug: true } }),
    ]);
    if (creator && business) {
      // The reply is saved either way; a mail failure must not lose it.
      await getEmailProvider()
        .send({ businessId: ticket.businessId, to: creator.email, kind: "SUPPORT", subject: `Re: ${ticket.subject}`, body: `${d.body}\n\nReply here: ${env().APP_URL}/${business.slug}/support/${ticket.id}` })
        .catch((e) => console.error("support email failed", e));
    }
    return { ok: true };
  });
}

export async function listSubscriptionPayments() {
  await requirePlatform("admin");
  return db.billingPayment.findMany({ where: { status: "PAID" }, orderBy: { paidAt: "desc" }, take: 100, include: { business: { select: { name: true } } } });
}

export async function listTeam() {
  const me = await requirePlatform("admin");
  return { me: me.id, team: await db.user.findMany({ where: { platformRole: { not: null } }, orderBy: { createdAt: "asc" }, select: { id: true, firstName: true, lastName: true, email: true, platformRole: true } }) };
}

const teamSchema = z.object({ email: z.string().trim().toLowerCase().email("Enter a valid email address"), role: z.enum(["ADMIN", "SUPPORT", "NONE"]) });

export async function setTeamRole(input: unknown): Promise<ActionResult> {
  const me = await requirePlatform("admin");
  return run<object>(async () => {
    const parsed = teamSchema.safeParse(input);
    if (!parsed.success) return fail(parsed.error.issues[0]!.message);
    const user = await db.user.findUnique({ where: { email: parsed.data.email }, select: { id: true, emailVerifiedAt: true } });
    if (!user?.emailVerifiedAt) return fail("That person must first sign up and verify their email.");
    if (user.id === me.id) return fail("You cannot change your own role.");
    const role = parsed.data.role === "NONE" ? null : parsed.data.role;
    await db.user.update({ where: { id: user.id }, data: { platformRole: role } });
    await db.auditLog.create({ data: { actorId: me.id, action: "platform.role_changed", entityType: "User", entityId: user.id, metadata: { role } } });
    return { ok: true };
  });
}
