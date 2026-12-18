import { GRACE_DAYS } from "@/config/plans";

const DAY = 86_400_000;

export type SubscriptionState = { daysLeft: number; locked: boolean; reason: "suspended" | "expired" | null };

export function subscriptionState(periodEnd: Date | null, suspendedAt: Date | null, now = new Date()): SubscriptionState {
  const daysLeft = periodEnd ? Math.ceil((periodEnd.getTime() - now.getTime()) / DAY) : 0;
  if (suspendedAt) return { daysLeft, locked: true, reason: "suspended" };
  const expired = !periodEnd || now.getTime() > periodEnd.getTime() + GRACE_DAYS * DAY;
  return { daysLeft, locked: expired, reason: expired ? "expired" : null };
}

/** Adds calendar months, keeping 31 Jan + 1 month inside February. */
export function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d;
}
