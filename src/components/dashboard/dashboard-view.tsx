import * as React from "react";
import Link from "next/link";
import { AlertTriangle, Activity, History, Landmark, ReceiptText, Truck, UserPlus, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { currencySymbol } from "@/config/locale";
import { formatSignedPct } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import type { ActivityKind } from "@/lib/activity";
import type { DashboardData, TransactionRow } from "@/server/services/dashboard";
import { SalesChart } from "./sales-chart";

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;
const activityIcon: Record<ActivityKind, { icon: LucideIcon; className: string }> = {
  payout: { icon: Landmark, className: "text-brand" },
  stock: { icon: AlertTriangle, className: "text-warning-fg" },
  purchase: { icon: Truck, className: "text-brand" },
  staff: { icon: UserPlus, className: "text-brand" },
  workspace: { icon: Activity, className: "text-brand" },
  sale: { icon: ReceiptText, className: "text-brand" },
  other: { icon: Activity, className: "text-muted-foreground" },
};
const statusBadge: Record<TransactionRow["status"], { label: string; tone: "success" | "warning" | "danger" | "neutral" }> = {
  SETTLED: { label: "Settled", tone: "success" },
  PENDING: { label: "Pending", tone: "warning" },
  FAILED: { label: "Failed", tone: "danger" },
  REFUNDED: { label: "Refunded", tone: "neutral" },
};

function SectionCard({ title, action, icon, children, className }: { title: string; action?: React.ReactNode; icon?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <div className="flex items-center justify-between px-6 pb-3 pt-5">
        <h2 className="font-display text-[18px] font-medium leading-tight">{title}</h2>
        {action ?? icon}
      </div>
      {children}
    </Card>
  );
}

export function DashboardView({ data, slug }: { data: DashboardData; slug: string }) {
  const { kpis, currency } = data;
  const money = (m: number) => formatMoney(m, { currency, fractionDigits: 0 });
  const sales = kpis.totalSales.changePct;
  const todayChange = kpis.todayRevenue.changePct;

  return (
    <main className="space-y-5 p-6">
      <div className="flex items-start justify-between">
        <PageHeader title="Overview" description={`Real-time sales, profit, inventory, and branch operations in ${currency} (${currencySymbol(currency)}).`} />
        <span className="pt-4 text-xs text-muted-foreground">{data.todayLabel}</span>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <StatCard
          label="Total sales" value={money(kpis.totalSales.minor)} hint="30-day cumulative gross"
          badge={sales === null ? undefined : { text: formatSignedPct(sales), tone: sales >= 0 ? "success" : "danger" }}
        />
        <StatCard
          label="Today's revenue" value={money(kpis.todayRevenue.minor)}
          badge={{ text: plural(kpis.todayRevenue.orders, "order", "orders"), tone: "success" }}
          hint={todayChange === null ? "No sales yesterday to compare with" : `${formatSignedPct(todayChange)} vs. same time yesterday`}
        />
        <StatCard label="Total expenses" value={money(kpis.expenses.minor)} badge={{ text: "30d", tone: "neutral" }} hint="Recorded business expenses" />
        <StatCard
          label="Estimated profit" value={money(kpis.profit.minor)} valueTone={kpis.profit.minor >= 0 ? "brand" : "danger"}
          badge={kpis.profit.marginLabel ? { text: kpis.profit.marginLabel, tone: "success" } : undefined} hint="Net after operating costs"
        />
      </div>

      <div className="grid grid-cols-5 gap-4">
        <StatCard size="sm" label="Total inventory value" value={money(kpis.inventoryValue)} />
        <StatCard size="sm" label="Number of products" value={plural(kpis.skuCount, "SKU", "SKUs")} />
        <StatCard
          size="sm" label="Low-stock products" value={plural(kpis.lowStock, "item", "items")}
          valueTone={kpis.lowStock > 0 ? "warning" : "default"} valueBadge={kpis.lowStock > 0 ? { text: "Reorder" } : undefined}
        />
        <StatCard size="sm" label="Pending orders" value={plural(kpis.pendingOrders, "order", "orders")} />
        <StatCard size="sm" label="Total customers" value={kpis.customers.toLocaleString("en")} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_315px] gap-6">
        <SalesChart series={data.series} currency={currency} />
        <SectionCard title="Top-selling products" action={<Link href={`/${slug}/reports`} className="text-[13px] font-semibold text-brand hover:underline">View all</Link>}>
          {data.topProducts.length === 0 ? (
            <CardContent className="pt-2 text-sm text-muted-foreground">No sales in the last 30 days.</CardContent>
          ) : (
            <ul className="px-6 pb-3">
              {data.topProducts.map((p, i) => (
                <li key={`${p.name}-${i}`} className="flex items-center justify-between gap-3 border-t py-3.5 first:border-t-0">
                  <div className="min-w-0">
                    <p className="truncate font-display text-[15px] font-semibold leading-tight" title={p.name}>{p.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{plural(p.units, "unit", "units")} sold</p>
                  </div>
                  <p className="tabular shrink-0 font-display text-[15px] font-semibold">{money(p.revenue)}</p>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_315px] gap-6">
        <SectionCard
          title="Recent transactions" className="overflow-hidden"
          action={<Link href={`/${slug}/payments`} className="text-[13px] font-semibold text-brand hover:underline">All transactions</Link>}
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="px-6">Reference</TableHead><TableHead>Customer</TableHead><TableHead>Channel</TableHead><TableHead>Status</TableHead><TableHead className="px-6 text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.transactions.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="px-6 py-8 text-center text-muted-foreground">No payments recorded yet.</TableCell></TableRow>
              ) : data.transactions.map((t) => {
                const badge = statusBadge[t.status];
                return (
                  <TableRow key={t.id}>
                    <TableCell className="whitespace-nowrap px-6 font-mono text-xs text-muted-foreground">{t.reference}</TableCell>
                    <TableCell className="font-medium">{t.customer}</TableCell>
                    <TableCell className="text-muted-foreground">{t.channel}</TableCell>
                    <TableCell><Badge tone={badge.tone}>{badge.label}</Badge></TableCell>
                    <TableCell className="tabular whitespace-nowrap px-6 text-right font-medium">{money(t.amount)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {data.anySimulatedPayments ? <p className="border-t px-6 py-3 text-xs text-muted-foreground">Payments are simulated until a payment provider is connected. No money has moved.</p> : null}
        </SectionCard>

        <SectionCard title="Recent business activities" icon={<History className="h-4 w-4 text-muted-foreground" aria-hidden />}>
          {data.activities.length === 0 ? (
            <CardContent className="pt-2 text-sm text-muted-foreground">Nothing has happened yet.</CardContent>
          ) : (
            <ul className="space-y-4 px-6 pb-5">
              {data.activities.map((a) => {
                const { icon: Icon, className } = activityIcon[a.kind];
                return (
                  <li key={a.id} className="flex gap-3">
                    <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${className}`} aria-hidden />
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-medium leading-5">{a.title}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{a.meta}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>
      </div>
    </main>
  );
}
