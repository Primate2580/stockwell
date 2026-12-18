import "server-only";
import { planFor } from "@/config/plans";
import { db } from "@/lib/db";

/** Returns why another outlet cannot be opened on the current plan, or null if it can. */
export async function outletLimitMessage(businessId: string): Promise<string | null> {
  const [sub, active] = await Promise.all([
    db.subscription.findUnique({ where: { businessId }, select: { plan: true } }),
    db.branch.count({ where: { businessId, isActive: true } }),
  ]);
  const plan = planFor(sub?.plan ?? "SINGLE");
  if (plan.maxOutlets === null || active < plan.maxOutlets) return null;
  return `Your ${plan.name} plan covers ${plan.outlets.toLowerCase()}. Upgrade on the Plan & Billing page to open another.`;
}
