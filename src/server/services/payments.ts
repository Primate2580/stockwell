import "server-only";
import { formatPct, lastLocalDays, pctChange, shortDayLabel } from "@/lib/format";
import { PAGE_SIZE, toCsv } from "@/lib/inventory";
import { toMinor, type Minor } from "@/lib/money";
import { assertCan, type TenantContext } from "@/server/auth/permissions";
import { dashboardRepository } from "@/server/repositories/dashboard";
import * as repo from "@/server/repositories/payments";
import type { PaymentQuery } from "@/server/validation/admin";
import type { ChartPoint } from "./dashboard";

const DAY = 86_400_000;
const minor = (v: unknown): Minor => toMinor(String(v ?? "0"));
const methodLabel: Record<string, string> = { CASH: "Cash", TRANSFER: "Bank transfer", CARD: "Card", OTHER: "Other" };

export type PaymentView = { id: string; reference: string; customer: string; receipt: string; channel: string; status: string; at: string; amount: Minor; simulated: boolean };

export type PaymentsPageData = {
  currency: string;
  branches: { id: string; name: string }[];
  selectedBranch: string;
  kpis: {
    gross: { minor: Minor; changePct: number | null };
    orders: { count: number; successRate: string | null };
    average: Minor;
    attention: { pending: number; pendingAmount: Minor; failed: number };
  };
  series: ChartPoint[];
  channels: { label: string; amount: Minor; sharePct: number }[];
  lowStock: number;
  rows: PaymentView[];
  total: number;
  anySimulated: boolean;
};

const describe = (r: repo.PaymentRow): PaymentView => ({
  id: r.id, reference: r.reference, customer: r.customer ?? "Walk-in customer", receipt: r.receiptNumber,
  channel: r.method === "CARD" ? `Card${r.cardBrand ? ` (${r.cardBrand})` : ""}${r.cardLast4 ? ` \u2022\u2022\u2022\u2022 ${r.cardLast4}` : ""}` : (methodLabel[r.method] ?? r.method),
  status: r.status, at: r.createdAt.toISOString(), amount: minor(r.amount), simulated: r.isSimulated,
});

export async function getPaymentsPage(ctx: TenantContext, business: { currency: string; timezone: string }, query: PaymentQuery): Promise<PaymentsPageData> {
  assertCan(ctx, "payments.view");
  const tz = business.timezone;
  const branches = await dashboardRepository.branches(ctx.businessId, ctx.branchIds);
  const selected = branches.some((b) => b.id === query.branch) ? query.branch : "";
  const scope = { businessId: ctx.businessId, branchIds: selected ? [selected] : ctx.branchIds };

  const now = new Date();
  const end = new Date(now.getTime() + 1);
  const from30 = new Date(now.getTime() - 30 * DAY);
  const from60 = new Date(now.getTime() - 60 * DAY);
  const from90 = new Date(now.getTime() - 90 * DAY);

  const [t30, tPrev, sales30, channels, daily, lowStock, list] = await Promise.all([
    repo.paymentTotals(scope, from30, end),
    repo.paymentTotals(scope, from60, from30),
    dashboardRepository.salesBetween(scope, from30, end),
    repo.channelShares(scope, from30),
    repo.dailyCollections(scope, from90, tz),
    dashboardRepository.lowStockCount(scope),
    repo.listPayments(scope, { ...query, branch: selected }),
  ]);

  const gross = minor(t30.collected);
  const attempts = t30.settled + t30.failed;
  const orders = Number(sales30.orders);
  const paid = new Map(daily.paid.map((r) => [r.day, minor(r.amount)]));
  const refunded = new Map(daily.refunded.map((r) => [r.day, minor(r.amount)]));
  const channelTotal = channels.reduce((s, c) => s + minor(c.amount), 0);

  return {
    currency: business.currency, branches, selectedBranch: selected,
    kpis: {
      gross: { minor: gross, changePct: pctChange(gross, minor(tPrev.collected)) },
      orders: { count: orders, successRate: attempts > 0 ? formatPct((t30.settled / attempts) * 100) : null },
      average: orders > 0 ? Math.round(minor(sales30.total) / orders) : 0,
      attention: { pending: t30.pending, pendingAmount: minor(t30.pendingAmount), failed: t30.failed },
    },
    series: lastLocalDays(90, tz, now).map((day) => ({ day, label: shortDayLabel(day), sales: paid.get(day) ?? 0, profit: refunded.get(day) ?? 0 })),
    channels: channels.map((c) => ({ label: methodLabel[c.method] ?? c.method, amount: minor(c.amount), sharePct: channelTotal > 0 ? (minor(c.amount) / channelTotal) * 100 : 0 })),
    lowStock,
    rows: list.rows.map(describe), total: list.total,
    anySimulated: list.rows.some((r) => r.isSimulated),
  };
}

export async function exportPaymentsCsv(ctx: TenantContext, query: PaymentQuery): Promise<string> {
  assertCan(ctx, "payments.view");
  const branches = await dashboardRepository.branches(ctx.businessId, ctx.branchIds);
  const selected = branches.some((b) => b.id === query.branch) ? query.branch : "";
  const { rows } = await repo.listPayments({ businessId: ctx.businessId, branchIds: selected ? [selected] : ctx.branchIds }, { ...query, branch: selected }, { all: true });
  const major = (m: Minor) => (m / 100).toFixed(2);
  return toCsv([
    ["Reference", "Receipt", "Customer", "Channel", "Status", "Date (UTC)", "Amount", "Simulated"],
    ...rows.map((r) => { const v = describe(r); return [v.reference, v.receipt, v.customer, v.channel, v.status, v.at.replace("T", " ").slice(0, 19), major(v.amount), v.simulated ? "yes" : "no"]; }),
  ]);
}

export { PAGE_SIZE };
