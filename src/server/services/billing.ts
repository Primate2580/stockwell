import "server-only";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { planFor, priceFor } from "@/config/plans";
import { db } from "@/lib/db";
import { addMonths } from "@/lib/subscription";
import { getBillingProvider } from "@/server/adapters/billing";
import { assertCan, type TenantContext } from "@/server/auth/permissions";
import { fail, type ActionResult } from "./result";
import { run } from "./run";

const checkoutSchema = z.object({ plan: z.enum(["SINGLE", "GROWTH", "UNLIMITED"]), interval: z.enum(["MONTHLY", "YEARLY"]) });

export async function getBillingPage(ctx: TenantContext) {
  assertCan(ctx, "billing.manage");
  const [subscription, payments, outlets] = await Promise.all([
    db.subscription.findUnique({ where: { businessId: ctx.businessId } }),
    db.billingPayment.findMany({ where: { businessId: ctx.businessId, status: "PAID" }, orderBy: { paidAt: "desc" }, take: 24 }),
    db.branch.count({ where: { businessId: ctx.businessId, isActive: true } }),
  ]);
  return { subscription, payments, outlets, provider: getBillingProvider()?.key ?? null };
}

export async function startCheckout(ctx: TenantContext, user: { email: string }, slug: string, input: unknown): Promise<ActionResult<{ url: string }>> {
  return run<{ url: string }>(async () => {
    assertCan(ctx, "billing.manage");
    const parsed = checkoutSchema.safeParse(input);
    if (!parsed.success) return fail("Choose a plan.");
    const { plan, interval } = parsed.data;
    const provider = getBillingProvider();
    if (!provider) return fail("Online payment is not set up yet. Please contact customer service.");

    const max = planFor(plan).maxOutlets;
    const outlets = await db.branch.count({ where: { businessId: ctx.businessId, isActive: true } });
    if (max !== null && outlets > max) return fail(`You have ${outlets} active outlets. Choose a bigger plan or deactivate some first.`);

    const amount = priceFor(plan, interval); // the price is always ours, never the browser's
    const reference = `sub_${Date.now().toString(36)}_${randomBytes(8).toString("hex")}`;
    await db.billingPayment.create({
      data: { businessId: ctx.businessId, reference, plan, interval, amount, provider: provider.key, isSimulated: provider.key === "simulated", createdById: ctx.userId },
    });
    const { url } = await provider.initialize({ reference, amount: amount * 100, email: user.email, slug });
    return { ok: true as const, url };
  });
}

/** Marks a payment paid and extends the subscription, exactly once however often it is called. */
async function activate(reference: string) {
  await db.$transaction(async (tx) => {
    const claimed = await tx.billingPayment.updateMany({ where: { reference, status: "PENDING" }, data: { status: "PAID", paidAt: new Date() } });
    if (claimed.count === 0) return;
    const payment = await tx.billingPayment.findUniqueOrThrow({ where: { reference } });
    const current = await tx.subscription.findUnique({ where: { businessId: payment.businessId } });
    const now = new Date();
    // Unused trial days, or unused days on the same plan, are kept.
    const keep = current && current.currentPeriodEnd > now && (current.status === "TRIAL" || current.plan === payment.plan);
    const currentPeriodEnd = addMonths(keep ? current.currentPeriodEnd : now, payment.interval === "YEARLY" ? 12 : 1);
    const data = { plan: payment.plan, status: "ACTIVE" as const, currentPeriodEnd };
    await tx.subscription.upsert({ where: { businessId: payment.businessId }, create: { businessId: payment.businessId, ...data }, update: data });
    await tx.auditLog.create({ data: { businessId: payment.businessId, actorId: payment.createdById, action: "subscription.paid", entityType: "BillingPayment", entityId: payment.id, metadata: { plan: payment.plan, interval: payment.interval } } });
  });
}

/** Asks the provider what really happened. Used by both the redirect back and the webhook. */
export async function confirmPayment(reference: string): Promise<{ slug: string; paid: boolean } | null> {
  const payment = await db.billingPayment.findUnique({ where: { reference }, include: { business: { select: { slug: true } } } });
  if (!payment) return null;
  const slug = payment.business.slug;
  if (payment.status === "PAID") return { slug, paid: true };
  const provider = getBillingProvider();
  if (!provider || provider.key !== payment.provider) return { slug, paid: false };
  const result = await provider.verify(reference);
  if (result.status === "success" && result.currency === payment.currency && result.amount >= Math.round(Number(payment.amount) * 100)) {
    await activate(reference);
    return { slug, paid: true };
  }
  if (result.status === "failed") await db.billingPayment.updateMany({ where: { reference, status: "PENDING" }, data: { status: "FAILED" } });
  return { slug, paid: false };
}

/** Development only: stands in for Paystack when no key is configured. */
export async function completeSimulatedPayment(ctx: TenantContext, reference: string): Promise<ActionResult> {
  return run<object>(async () => {
    assertCan(ctx, "billing.manage");
    if (getBillingProvider()?.key !== "simulated") return fail("Simulation is switched off.");
    const payment = await db.billingPayment.findFirst({ where: { reference, businessId: ctx.businessId, provider: "simulated" } });
    if (!payment) return fail("Payment not found.");
    await activate(reference);
    return { ok: true };
  });
}
