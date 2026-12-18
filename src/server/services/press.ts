import "server-only";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { getEmailProvider } from "@/server/adapters";
import { AccessError, assertBranch, assertCan, type TenantContext } from "@/server/auth/permissions";
import { becameLow, newPaperSchema, paperMoveSchema, paperSettingsSchema } from "@/server/validation/press";
import { zodFieldErrors } from "@/server/validation/errors";
import { fail, type ActionResult } from "./result";
import { run } from "./run";

async function assertPress(businessId: string) {
  const press = await db.business.findFirst({ where: { id: businessId, businessType: "PRINTING_PRESS" }, select: { id: true } });
  if (!press) throw new AccessError("Not a printing press.");
}

const branchScope = (ctx: TenantContext) => (ctx.branchIds ? { in: ctx.branchIds } : undefined);

export async function getPaperPage(ctx: TenantContext) {
  assertCan(ctx, "paper.view");
  await assertPress(ctx.businessId);
  const scope = { businessId: ctx.businessId, branchId: branchScope(ctx) };
  const [branches, papers, movements] = await Promise.all([
    db.branch.findMany({ where: { businessId: ctx.businessId, isActive: true, id: branchScope(ctx) }, orderBy: { createdAt: "asc" }, select: { id: true, name: true } }),
    db.paperStock.findMany({ where: { ...scope, isActive: true }, orderBy: [{ gsm: "asc" }, { size: "asc" }], include: { branch: { select: { name: true } } } }),
    db.paperMovement.findMany({ where: { businessId: ctx.businessId, paper: { branchId: branchScope(ctx) } }, orderBy: { createdAt: "desc" }, take: 25, include: { paper: { select: { gsm: true, size: true, label: true } } } }),
  ]);
  return { branches, papers, movements };
}

export async function addPaper(ctx: TenantContext, input: unknown): Promise<ActionResult> {
  return run<object>(async () => {
    assertCan(ctx, "paper.manage");
    await assertPress(ctx.businessId);
    const parsed = newPaperSchema.safeParse(input);
    if (!parsed.success) return fail("Please check the highlighted fields.", { fieldErrors: zodFieldErrors(parsed.error) });
    const d = parsed.data;
    assertBranch(ctx, d.branchId);
    const branch = await db.branch.findFirst({ where: { id: d.branchId, businessId: ctx.businessId, isActive: true }, select: { id: true } });
    if (!branch) return fail("Choose one of your outlets.");
    const key = { businessId: ctx.businessId, branchId: d.branchId, gsm: d.gsm, size: d.size, label: d.label };
    const existing = await db.paperStock.findFirst({ where: key });
    if (existing?.isActive) return fail("That paper is already in the list. Record a supply or a count instead.");
    await db.$transaction(async (tx) => {
      const paper = existing
        ? await tx.paperStock.update({ where: { id: existing.id }, data: { isActive: true, reams: d.reams, lowAt: d.lowAt } })
        : await tx.paperStock.create({ data: { ...key, reams: d.reams, lowAt: d.lowAt } });
      await tx.paperMovement.create({ data: { businessId: ctx.businessId, paperId: paper.id, type: "OPENING", delta: d.reams - (existing?.reams ?? 0), after: d.reams, createdById: ctx.userId } });
    });
    return { ok: true };
  });
}

export async function movePaper(ctx: TenantContext, input: unknown): Promise<ActionResult<{ reams: number }>> {
  return run<{ reams: number }>(async () => {
    const parsed = paperMoveSchema.safeParse(input);
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Check the figures.");
    const d = parsed.data;
    // Front desk staff may count and record usage; only managers and owners record new supply.
    assertCan(ctx, d.type === "SUPPLY" ? "paper.manage" : "paper.count");
    await assertPress(ctx.businessId);

    const outcome = await db.$transaction(async (tx) => {
      // Lock the row so two people recording at once cannot overwrite each other.
      await tx.$queryRaw`SELECT id FROM paper_stocks WHERE id = ${d.paperId} AND "businessId" = ${ctx.businessId} FOR UPDATE`;
      const paper = await tx.paperStock.findFirst({ where: { id: d.paperId, businessId: ctx.businessId, isActive: true }, include: { branch: { select: { name: true } } } });
      if (!paper) return null;
      assertBranch(ctx, paper.branchId);
      const after = d.type === "COUNT" ? d.quantity : paper.reams + (d.type === "SUPPLY" ? d.quantity : -d.quantity);
      if (after < 0) return { short: paper.reams } as const;
      await tx.paperStock.update({ where: { id: paper.id }, data: { reams: after } });
      await tx.paperMovement.create({ data: { businessId: ctx.businessId, paperId: paper.id, type: d.type, delta: after - paper.reams, after, note: d.note || null, createdById: ctx.userId } });
      const low = becameLow(paper.reams, after, paper.lowAt);
      const name = `${paper.gsm}gsm ${paper.size}${paper.label ? ` ${paper.label}` : ""}`;
      if (low) await tx.notification.create({ data: { businessId: ctx.businessId, type: "LOW_STOCK", title: `Low paper: ${name}`, body: `${after} reams left at ${paper.branch.name} (warning level ${paper.lowAt}).` } });
      return { after, low, name, branchId: paper.branchId, branchName: paper.branch.name } as const;
    });

    if (!outcome) return fail("That paper is no longer in the list.");
    if ("short" in outcome) return fail(`Only ${outcome.short} reams are recorded. Count the shelf first if that looks wrong.`);
    if (outcome.low) await emailLowStock(ctx.businessId, outcome);
    return { ok: true as const, reams: outcome.after };
  });
}

/** Owners and managers who can see that outlet get an email. A mail failure never undoes the count. */
async function emailLowStock(businessId: string, p: { name: string; after: number; branchId: string; branchName: string }) {
  const members = await db.membership.findMany({
    where: { businessId, status: "ACTIVE", role: { in: ["OWNER", "ADMIN", "MANAGER"] }, OR: [{ branches: { none: {} } }, { branches: { some: { branchId: p.branchId } } }] },
    select: { user: { select: { email: true } } },
    take: 20,
  });
  const mailer = getEmailProvider();
  await Promise.allSettled(members.map((m) => mailer.send({
    businessId, to: m.user.email, kind: "LOW_STOCK", subject: `Low paper stock: ${p.name}`,
    body: `${p.name} is down to ${p.after} reams at ${p.branchName}.\n\nSign in to record a supply: ${env().APP_URL}/login`,
  })));
}

export async function updatePaperSettings(ctx: TenantContext, input: unknown): Promise<ActionResult> {
  return run<object>(async () => {
    assertCan(ctx, "paper.manage");
    await assertPress(ctx.businessId);
    const parsed = paperSettingsSchema.safeParse(input);
    if (!parsed.success) return fail("Check the warning level.");
    const { paperId, ...data } = parsed.data;
    const changed = await db.paperStock.updateMany({ where: { id: paperId, businessId: ctx.businessId, branchId: branchScope(ctx) }, data });
    return changed.count ? { ok: true } : fail("That paper is no longer in the list.");
  });
}
