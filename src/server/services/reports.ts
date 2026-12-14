import "server-only";
import { toCsv } from "@/lib/inventory";
import { toMinor, type Minor } from "@/lib/money";
import { assertCan, type TenantContext } from "@/server/auth/permissions";
import { dashboardRepository } from "@/server/repositories/dashboard";
import * as repo from "@/server/repositories/reports";
import type { ReportQuery } from "@/server/validation/admin";

const DAY = 86_400_000;
const minor = (v: unknown): Minor => toMinor(String(v ?? "0"));
const methodLabel: Record<string, string> = { CASH: "Cash", TRANSFER: "Bank transfer", CARD: "Card", OTHER: "Other" };

export type ReportData = {
  currency: string;
  days: number;
  branches: { id: string; name: string }[];
  selectedBranch: string;
  kpis: { sales: Minor; orders: number; average: Minor; grossProfit: Minor; margin: number | null; discounts: Minor; tax: Minor; refunds: Minor };
  topProducts: { name: string; units: number; revenue: Minor; profit: Minor }[];
  categories: { name: string; units: number; revenue: Minor }[];
  branchSales: { name: string; orders: number; revenue: Minor }[];
  cashiers: { name: string; orders: number; revenue: Minor }[];
  methods: { label: string; payments: number; amount: Minor }[];
};

async function scopeFor(ctx: TenantContext, requested: string) {
  const branches = await dashboardRepository.branches(ctx.businessId, ctx.branchIds);
  const selected = branches.some((b) => b.id === requested) ? requested : "";
  return { branches, selected, scope: { businessId: ctx.businessId, branchIds: selected ? [selected] : ctx.branchIds } };
}

export async function getReport(ctx: TenantContext, business: { currency: string }, query: ReportQuery): Promise<ReportData> {
  assertCan(ctx, "reports.view");
  const { branches, selected, scope } = await scopeFor(ctx, query.branch);
  const days = Number(query.range);
  const from = new Date(Date.now() - days * DAY);

  const [t, refunds, profit, top, cats, byBranch, cashiers, methods] = await Promise.all([
    repo.totals(scope, from), repo.refundsTotal(scope, from), repo.grossProfit(scope, from), repo.topProducts(scope, from),
    repo.byCategory(scope, from), repo.byBranch(scope, from), repo.byCashier(scope, from), repo.byMethod(scope, from),
  ]);
  const sales = minor(t.sales);
  const grossProfit = minor(profit);
  return {
    currency: business.currency, days, branches, selectedBranch: selected,
    kpis: {
      sales, orders: Number(t.orders), average: Number(t.orders) > 0 ? Math.round(sales / Number(t.orders)) : 0, grossProfit,
      margin: sales > 0 ? (grossProfit / sales) * 100 : null, discounts: minor(t.discounts), tax: minor(t.tax), refunds: minor(refunds),
    },
    topProducts: top.map((p) => ({ name: p.variant && p.variant !== "Default" ? `${p.name} \u2014 ${p.variant}` : p.name, units: Number(p.units), revenue: minor(p.revenue), profit: minor(p.profit) })),
    categories: cats.map((c) => ({ name: c.name, units: Number(c.units), revenue: minor(c.revenue) })),
    branchSales: byBranch.map((b) => ({ name: b.name, orders: Number(b.orders), revenue: minor(b.revenue) })),
    cashiers: cashiers.map((c) => ({ name: c.name, orders: Number(c.orders), revenue: minor(c.revenue) })),
    methods: methods.map((m) => ({ label: methodLabel[m.method] ?? m.method, payments: Number(m.payments), amount: minor(m.amount) })),
  };
}

export async function exportReportCsv(ctx: TenantContext, business: { timezone: string }, query: ReportQuery): Promise<string> {
  assertCan(ctx, "reports.view");
  const { scope } = await scopeFor(ctx, query.branch);
  const from = new Date(Date.now() - Number(query.range) * DAY);
  const rows = await repo.daily(scope, from, business.timezone);
  const major = (v: unknown) => (minor(v) / 100).toFixed(2);
  return toCsv([
    ["Date", "Orders", "Gross sales", "Discounts", "Tax", "Gross profit"],
    ...rows.map((r) => [r.day, r.orders, major(r.sales), major(r.discounts), major(r.tax), major(r.profit)]),
  ]);
}
