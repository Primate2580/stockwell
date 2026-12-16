import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, Download, PieChart } from "lucide-react";
import { SalesChart } from "@/components/dashboard/sales-chart";
import { PaymentStatusFilter } from "@/components/directory/payment-status-filter";
import { UrlSearch, UrlSelect } from "@/components/directory/url-controls";
import { PagedFooter } from "@/components/inventory/inventory-filters";
import { Topbar, TopbarTitle } from "@/components/layout/topbar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow, TableShell } from "@/components/ui/table";
import { formatSignedPct } from "@/lib/format";
import { PAGE_SIZE } from "@/lib/inventory";
import { formatMoney } from "@/lib/money";
import { getTenant } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { defaultSegment } from "@/server/auth/nav-access";
import { getPaymentsPage } from "@/server/services/payments";
import { parsePaymentQuery } from "@/server/validation/admin";

export const metadata = { title: "Payments" };
export const dynamic = "force-dynamic";

const statusBadge = { SETTLED: { label: "Settled", tone: "success" }, PENDING: { label: "Pending", tone: "warning" }, FAILED: { label: "Failed", tone: "danger" }, REFUNDED: { label: "Refunded", tone: "neutral" } } as const;
const shades = ["bg-brand", "bg-teal-600", "bg-slate-600", "bg-slate-400"];

export default async function Page({ params, searchParams }: { params: Promise<{ businessSlug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { businessSlug } = await params;
  const { ctx, business } = await getTenant(businessSlug);
  if (!can(ctx, "payments.view")) redirect(`/${businessSlug}/${defaultSegment(ctx)}`);
  const query = parsePaymentQuery(await searchParams);
  const data = await getPaymentsPage(ctx, { currency: business.currency, timezone: business.timezone }, query);
  const money = (m: number) => formatMoney(m, { currency: business.currency, fractionDigits: 0 });
  const exact = (m: number) => formatMoney(m, { currency: business.currency, fractionDigits: 2 });
  const { kpis } = data;
  const when = (iso: string) => new Intl.DateTimeFormat("en", { timeZone: business.timezone, month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", hour12: false }).format(new Date(iso));
  const exportParams = new URLSearchParams({ business: business.slug });
  for (const k of ["q", "status", "branch"] as const) if (query[k] && query[k] !== "all") exportParams.set(k, query[k]);

  return (
    <>
      <Topbar left={<TopbarTitle>Payments</TopbarTitle>} right={<Button asChild variant="outline" size="md"><a href={`/api/payments/export?${exportParams.toString()}`} download><Download />Export report</a></Button>} />
      <main className="space-y-6 p-6">
        <PageHeader title="Payments overview" description="Collections, payment channels and transactions across your branches." />

        <div className="grid grid-cols-4 gap-4">
          <StatCard label="Gross volume" value={money(kpis.gross.minor)} hint="Collected in the last 30 days" badge={kpis.gross.changePct === null ? undefined : { text: formatSignedPct(kpis.gross.changePct), tone: kpis.gross.changePct >= 0 ? "success" : "danger" }} />
          <StatCard label="Completed orders" value={kpis.orders.count.toLocaleString("en")} hint={kpis.orders.successRate ? `${kpis.orders.successRate} payment success rate` : "No payments yet"} />
          <StatCard label="Average order value" value={money(kpis.average)} hint="Last 30 days" />
          <StatCard label="Needs attention" value={`${kpis.attention.pending + kpis.attention.failed} payments`} valueTone={kpis.attention.pending + kpis.attention.failed > 0 ? "warning" : "default"} hint={`${kpis.attention.pending} pending (${money(kpis.attention.pendingAmount)}) · ${kpis.attention.failed} failed`} />
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)_340px] gap-6">
          <SalesChart series={data.series} currency={business.currency} title="Revenue & cash flow" description="Daily payments collected compared with refunds" names={["Collected", "Refunded"]} emptyText="No payments collected in this period yet." />
          <div className="space-y-6">
            <Card className="p-5">
              <div className="flex items-start justify-between"><div><h2 className="font-display text-[17px] font-medium">Payment channels</h2><p className="text-xs text-muted-foreground">Share of collected volume (30d)</p></div><PieChart className="h-4 w-4 text-muted-foreground" aria-hidden /></div>
              {data.channels.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">No payments in the last 30 days.</p> : (
                <ul className="mt-4 space-y-3.5">
                  {data.channels.map((c, i) => (
                    <li key={c.label}>
                      <div className="flex items-center justify-between text-[13px]"><span className="font-medium">{c.label}</span><span className="tabular text-xs font-semibold">{Math.round(c.sharePct)}% · {money(c.amount)}</span></div>
                      <div className="mt-1.5 h-1.5 rounded-full bg-muted" role="img" aria-label={`${c.label}: ${Math.round(c.sharePct)} percent`}><div className={`h-full rounded-full ${shades[i % shades.length]}`} style={{ width: `${Math.max(2, c.sharePct)}%` }} /></div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card className="flex items-center justify-between p-5">
              <div><p className="text-xs text-muted-foreground">Low-stock alerts</p><p className="font-display text-[17px] font-semibold">{data.lowStock} low-stock {data.lowStock === 1 ? "SKU" : "SKUs"}</p></div>
              {can(ctx, "products.view") ? <Button asChild variant="outline" size="md"><Link href={`/${business.slug}/inventory?stock=low`}>Restock<ChevronRight /></Link></Button> : null}
            </Card>
          </div>
        </div>

        <section aria-labelledby="tx">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="tx" className="flex items-center gap-2 font-display text-[18px] font-medium">Transactions <Badge tone="neutral">{data.total.toLocaleString("en")}</Badge></h2>
            <PaymentStatusFilter value={query.status} />
          </div>
          <div className="mb-3 flex items-center gap-3 rounded-xl border bg-white p-4 shadow-card">
            <UrlSearch initial={query.q} label="Search payments" placeholder="Search reference, receipt number or customer…" />
            {data.branches.length > 1 ? <UrlSelect param="branch" label="Branch" value={data.selectedBranch || "all"} defaultValue="all" width={180} options={[{ value: "all", label: "All branches" }, ...data.branches.map((b) => ({ value: b.id, label: b.name }))]} /> : null}
          </div>
          <TableShell>
            <Table>
              <TableHeader><TableRow><TableHead className="px-6">Reference</TableHead><TableHead>Customer</TableHead><TableHead>Channel</TableHead><TableHead>Status</TableHead><TableHead>Date</TableHead><TableHead className="px-6 text-right">Amount</TableHead></TableRow></TableHeader>
              <TableBody>
                {data.rows.length === 0 ? (
                  <TableRow><TableCell colSpan={6}><EmptyState title="No transactions found" description="Payments taken at the point of sale appear here." className="py-14" /></TableCell></TableRow>
                ) : data.rows.map((t) => {
                  const b = statusBadge[t.status as keyof typeof statusBadge] ?? { label: t.status, tone: "neutral" as const };
                  return (
                    <TableRow key={t.id}>
                      <TableCell className="px-6 font-mono text-xs text-muted-foreground">{t.reference}</TableCell>
                      <TableCell><p className="font-medium">{t.customer}</p><p className="text-xs text-muted-foreground">Receipt {t.receipt}</p></TableCell>
                      <TableCell className="text-muted-foreground">{t.channel}</TableCell>
                      <TableCell><Badge tone={b.tone}>{b.label}</Badge></TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{when(t.at)}</TableCell>
                      <TableCell className="tabular whitespace-nowrap px-6 text-right font-medium">{exact(t.amount)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            {data.anySimulated ? <p className="border-t px-6 py-3 text-xs text-muted-foreground">Payments are simulated until a payment provider is connected. No money has moved, and there are no payouts or balances to show yet.</p> : null}
            <TableFooter><PagedFooter page={query.page} pageSize={PAGE_SIZE} total={data.total} noun="transactions" /></TableFooter>
          </TableShell>
        </section>
      </main>
    </>
  );
}
