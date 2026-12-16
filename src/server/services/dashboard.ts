import "server-only";
import { timezoneFor } from "@/config/locale";
import { describeActivity, type ActivityKind } from "@/lib/activity";
import { formatPct, lastLocalDays, localDay, longDateLabel, pctChange, shortDayLabel, timeAgo } from "@/lib/format";
import { toMinor, type Minor } from "@/lib/money";
import { assertCan, can, type TenantContext } from "@/server/auth/permissions";
import { dashboardRepository as repo, type Scope } from "@/server/repositories/dashboard";

const DAY = 86_400_000;
export const CHART_DAYS = 90;

/** Raw Decimal / string / number from the database -> integer minor units. */
const minor = (v: unknown): Minor => toMinor(String(v ?? "0"));

export type ChartPoint = { day: string; label: string; sales: Minor; profit: Minor };
export type TopProduct = { name: string; units: number; revenue: Minor };
export type TransactionRow = {
  id: string; reference: string; customer: string; channel: string;
  status: "SETTLED" | "PENDING" | "FAILED" | "REFUNDED"; amount: Minor; simulated: boolean;
};
export type ActivityRow = { id: string; kind: ActivityKind; title: string; meta: string };

export type DashboardData = {
  currency: string;
  todayLabel: string;
  branches: { id: string; name: string }[];
  selectedBranch: string | null;
  kpis: {
    totalSales: { minor: Minor; changePct: number | null };
    todayRevenue: { minor: Minor; orders: number; changePct: number | null };
    expenses: { minor: Minor };
    profit: { minor: Minor; marginLabel: string | null };
    inventoryValue: Minor;
    skuCount: number;
    lowStock: number;
    pendingOrders: number;
    customers: number;
  };
  series: ChartPoint[];
  topProducts: TopProduct[];
  transactions: TransactionRow[];
  activities: ActivityRow[];
  anySimulatedPayments: boolean;
};

const methodLabel = { CASH: "Cash", TRANSFER: "Bank transfer", CARD: "Card", OTHER: "Other" } as const;

export async function getDashboard(
  ctx: TenantContext,
  business: { currency: string; timezone: string },
  requestedBranch?: string | null,
): Promise<DashboardData> {
  assertCan(ctx, "dashboard.view");
  const tz = business.timezone;

  // Only branches this member may use can be selected; anything else falls back to "all my branches".
  const branches = await repo.branches(ctx.businessId, ctx.branchIds);
  const selectedBranch = requestedBranch && branches.some((b) => b.id === requestedBranch) ? requestedBranch : null;
  const scope: Scope = { businessId: ctx.businessId, branchIds: selectedBranch ? [selectedBranch] : ctx.branchIds };

  const now = new Date();
  const end = new Date(now.getTime() + 1);
  const todayStart = await repo.localDayStart(tz);
  const yesterdayStart = new Date(todayStart.getTime() - DAY);
  const yesterdaySameTime = new Date(yesterdayStart.getTime() + (now.getTime() - todayStart.getTime()));
  const from30 = new Date(now.getTime() - 30 * DAY);
  const from60 = new Date(now.getTime() - 60 * DAY);
  const seriesFrom = new Date(todayStart.getTime() - (CHART_DAYS - 1) * DAY);
  const expenseFromDay = localDay(new Date(now.getTime() - 29 * DAY), tz);
  const expenseToDay = localDay(now, tz);

  const [sales30, salesPrev30, today, yesterday, expenses, series, invValue, lowStock, skus, customers, pending, top, payments, audit] = await Promise.all([
    repo.salesBetween(scope, from30, end),
    repo.salesBetween(scope, from60, from30),
    repo.salesBetween(scope, todayStart, end),
    repo.salesBetween(scope, yesterdayStart, yesterdaySameTime),
    repo.expensesBetweenDays(scope, expenseFromDay, expenseToDay),
    repo.dailySeries(scope, seriesFrom, tz),
    repo.inventoryValue(scope),
    repo.lowStockCount(scope),
    repo.skuCount(ctx.businessId),
    repo.customerCount(ctx.businessId),
    repo.pendingOrders(scope),
    repo.topSelling(scope, from30, 4),
    repo.recentPayments(scope, 4),
    repo.recentAudit(ctx.businessId, 12),
  ]);

  const salesMinor = minor(sales30.total);
  const expensesMinor = minor(expenses);
  const profitMinor = salesMinor - expensesMinor;
  const margin = salesMinor > 0 ? (profitMinor / salesMinor) * 100 : null;

  const byDay = new Map(series.map((r) => [r.day, r]));
  const points: ChartPoint[] = lastLocalDays(CHART_DAYS, tz, now).map((day) => {
    const row = byDay.get(day);
    return { day, label: shortDayLabel(day), sales: row ? minor(row.sales) : 0, profit: row ? minor(row.profit) : 0 };
  });

  // Activity: payout events are finance information, so they are only shown to people who may see payments.
  const visibleAudit = audit.filter((a) => a.action !== "sale.completed" && (can(ctx, "payments.view") || !a.action.startsWith("payout."))).slice(0, 4);
  const actorIds = [...new Set(visibleAudit.map((a) => a.actorId).filter((id): id is string => !!id))];
  const actors = new Map((await repo.userNames(actorIds)).map((u) => [u.id, `${u.firstName} ${u.lastName}`]));

  return {
    currency: business.currency,
    todayLabel: longDateLabel(now, tz),
    branches,
    selectedBranch,
    kpis: {
      totalSales: { minor: salesMinor, changePct: pctChange(salesMinor, minor(salesPrev30.total)) },
      todayRevenue: { minor: minor(today.total), orders: Number(today.orders), changePct: pctChange(minor(today.total), minor(yesterday.total)) },
      expenses: { minor: expensesMinor },
      profit: { minor: profitMinor, marginLabel: margin === null ? null : formatPct(margin) },
      inventoryValue: minor(invValue),
      skuCount: skus,
      lowStock,
      pendingOrders: pending,
      customers,
    },
    series: points,
    topProducts: top.map((t) => ({
      name: t.variant && t.variant !== "Default" ? `${t.name} \u2014 ${t.variant}` : t.name,
      units: Number(t.units),
      revenue: minor(t.revenue),
    })),
    transactions: payments.map((p) => {
      const c = p.order.customer;
      return {
        id: p.id,
        reference: p.reference,
        customer: c ? `${c.name}${c.city ? ` \u00b7 ${c.city}` : ""}` : "Walk-in customer",
        channel: p.method === "CARD" && p.cardBrand ? `Card (${p.cardBrand})` : methodLabel[p.method],
        status: p.status,
        amount: minor(p.amount),
        simulated: p.isSimulated,
      };
    }),
    activities: visibleAudit.map((a) => {
      const text = describeActivity({ action: a.action, metadata: a.metadata, actorName: a.actorId ? (actors.get(a.actorId) ?? null) : null, currency: business.currency });
      return { id: a.id, kind: text.kind, title: text.title, meta: [timeAgo(a.createdAt, now, tz), text.detail].filter(Boolean).join(" \u00b7 ") };
    }),
    anySimulatedPayments: payments.some((p) => p.isSimulated),
  };
}
