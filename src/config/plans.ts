import type { BillingInterval, PlanTier } from "@/generated/prisma/enums";

/**
 * Subscription plans. PRICES ARE PLACEHOLDERS: set your own here; the pricing page,
 * billing page and Paystack charge all read from this file.
 */
export type Plan = { tier: PlanTier; name: string; outlets: string; maxOutlets: number | null; monthly: number; yearly: number; description: string };

export const PLANS: Plan[] = [
  { tier: "SINGLE", name: "Single", outlets: "1 outlet", maxOutlets: 1, monthly: 10_000, yearly: 100_000, description: "One shop, warehouse or press." },
  { tier: "GROWTH", name: "Growth", outlets: "Up to 5 outlets", maxOutlets: 5, monthly: 30_000, yearly: 300_000, description: "For businesses with 2 to 5 outlets." },
  { tier: "UNLIMITED", name: "Business", outlets: "Unlimited outlets", maxOutlets: null, monthly: 75_000, yearly: 750_000, description: "Open as many outlets as you need." },
];

export const TRIAL_DAYS = 14;
/** Days a business keeps working after its trial or paid period ends. */
export const GRACE_DAYS = 3;

export const planFor = (tier: PlanTier) => PLANS.find((p) => p.tier === tier)!;
export const priceFor = (tier: PlanTier, interval: BillingInterval) => (interval === "YEARLY" ? planFor(tier).yearly : planFor(tier).monthly);
