import { redirect } from "next/navigation";
import { Download } from "lucide-react";
import { UrlSelect } from "@/components/directory/url-controls";
import { Topbar, TopbarTitle } from "@/components/layout/topbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { StatCard } from "@/components/ui/stat-card";
import { formatPct } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import { getTenant } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { defaultSegment } from "@/server/auth/nav-access";
import { getReport } from "@/server/services/reports";
import { parseReportQuery } from "@/server/validation/admin";

export const metadata = { title: "Reports & Analytics" };
export const dynamic = "force-dynamic";

const ranges = [{ value: "7", label: "Last 7 days" }, { value: "30", label: "Last 30 days" }, { value: "90", label: "Last 90 days" }, { value: "365", label: "Last 12 months" }];

/** A ranked list with a bar behind each value, scaled to the largest. */
function Ranked({ title, rows, empty, money }: { title: string; rows: { name: string; sub: string; value: number }[]; empty: string; money: (m: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <Card className="p-5">
      <h2 className="font-display text-[17px] font-medium">{title}</h2>
      {rows.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">{empty}</p> : (
        <ul className="mt-4 space-y-3.5">
          {rows.map((r) => (
            <li key={r.name}>
              <div className="flex items-baseline justify-between gap-3 text-[13px]"><span className="min-w-0 truncate font-medium">{r.name}</span><span className="tabular shrink-0 font-semibold">{money(r.value)}</span></div>
              <div className="mt-1 h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-brand" style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} /></div>
              <p className="mt-0.5 text-xs text-muted-foreground">{r.sub}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default async function Page({ params, searchParams }: { params: Promise<{ businessSlug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { businessSlug } = await params;
  const { ctx, business } = await getTenant(businessSlug);
  if (!can(ctx, "reports.view")) redirect(`/${businessSlug}/${defaultSegment(ctx)}`);
  const query = parseReportQuery(await searchParams);
  const r = await getReport(ctx, { currency: business.currency }, query);
  const money = (m: number) => formatMoney(m, { currency: r.currency, fractionDigits: 0 });
  const exportParams = new URLSearchParams({ business: business.slug, range: query.range });
  if (r.selectedBranch) exportParams.set("branch", r.selectedBranch);
  const k = r.kpis;
  const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;

  return (
    <>
      <Topbar left={<TopbarTitle>Reports &amp; Analytics</TopbarTitle>} right={<Button asChild variant="outline" size="md"><a href={`/api/reports/export?${exportParams.toString()}`} download><Download />Export daily sales</a></Button>} />
      <main className="space-y-6 p-6">
        <div className="flex items-center gap-3">
          <UrlSelect param="range" label="Period" value={query.range} defaultValue="30" width={170} options={ranges} />
          {r.branches.length > 1 ? <UrlSelect param="branch" label="Branch" value={r.selectedBranch || "all"} defaultValue="all" width={190} options={[{ value: "all", label: "All branches" }, ...r.branches.map((b) => ({ value: b.id, label: b.name }))]} /> : null}
          <p className="text-xs text-muted-foreground">Completed and partly refunded sales only.</p>
        </div>

        <div className="grid grid-cols-4 gap-4">
          <StatCard label="Gross sales" value={money(k.sales)} hint={plural(k.orders, "sale", "sales")} />
          <StatCard label="Average sale" value={money(k.average)} hint={`Over ${r.days} days`} />
          <StatCard label="Gross profit" value={money(k.grossProfit)} valueTone={k.grossProfit >= 0 ? "brand" : "danger"} hint="Sales without tax, minus cost of goods" badge={k.margin === null ? undefined : { text: formatPct(k.margin), tone: "success" }} />
          <StatCard label="Refunds" value={money(k.refunds)} hint="Recorded in this period" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <StatCard size="sm" label="Discounts given" value={money(k.discounts)} />
          <StatCard size="sm" label="Tax collected" value={money(k.tax)} />
        </div>

        <div className="grid grid-cols-2 gap-6">
          <Ranked title="Top products" empty="No sales in this period." money={money} rows={r.topProducts.map((p) => ({ name: p.name, sub: `${plural(p.units, "unit", "units")} · profit ${money(p.profit)}`, value: p.revenue }))} />
          <Ranked title="Sales by category" empty="No sales in this period." money={money} rows={r.categories.map((c) => ({ name: c.name, sub: plural(c.units, "unit", "units"), value: c.revenue }))} />
          <Ranked title="Sales by branch" empty="No sales in this period." money={money} rows={r.branchSales.map((b) => ({ name: b.name, sub: plural(b.orders, "sale", "sales"), value: b.revenue }))} />
          <Ranked title="Sales by cashier" empty="No sales in this period." money={money} rows={r.cashiers.map((c) => ({ name: c.name, sub: plural(c.orders, "sale", "sales"), value: c.revenue }))} />
          <Ranked title="Payments by method" empty="No payments in this period." money={money} rows={r.methods.map((m) => ({ name: m.label, sub: plural(m.payments, "payment", "payments"), value: m.amount }))} />
        </div>
      </main>
    </>
  );
}
