import { redirect } from "next/navigation";
import { AddExpenseButton, ExpenseRowActions } from "@/components/directory/expense-forms";
import { UrlSearch, UrlSelect } from "@/components/directory/url-controls";
import { PagedFooter } from "@/components/inventory/inventory-filters";
import { Topbar, TopbarTitle } from "@/components/layout/topbar";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { StatCard } from "@/components/ui/stat-card";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow, TableShell } from "@/components/ui/table";
import { PAGE_SIZE } from "@/lib/inventory";
import { formatMoney } from "@/lib/money";
import { getTenant } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { defaultSegment } from "@/server/auth/nav-access";
import { getExpenses } from "@/server/services/directory";
import { parseExpenseQuery } from "@/server/validation/directory";

export const metadata = { title: "Expenses" };
export const dynamic = "force-dynamic";

const rangeLabel = { "7": "Last 7 days", "30": "Last 30 days", "90": "Last 90 days", all: "All time" } as const;
const methodLabel: Record<string, string> = { CASH: "Cash", TRANSFER: "Bank transfer", CARD: "Card", OTHER: "Other" };

export default async function Page({ params, searchParams }: { params: Promise<{ businessSlug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { businessSlug } = await params;
  const { ctx, business } = await getTenant(businessSlug);
  if (!can(ctx, "expenses.manage")) redirect(`/${businessSlug}/${defaultSegment(ctx)}`);
  const query = parseExpenseQuery(await searchParams);
  const data = await getExpenses(ctx, query);
  const refs = { slug: business.slug, branches: data.branches, suppliers: data.suppliers, categories: data.categories, defaultBranch: data.selectedBranch };
  const day = (iso: string) => new Intl.DateTimeFormat("en", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" }).format(new Date(`${iso}T00:00:00Z`));

  return (
    <>
      <Topbar left={<TopbarTitle>Expenses</TopbarTitle>} right={<AddExpenseButton refs={refs} />} />
      <main className="space-y-4 p-6">
        <div className="grid grid-cols-3 gap-4">
          <StatCard size="md" label={`Total expenses · ${rangeLabel[query.range]}`} value={formatMoney(data.sum, { currency: business.currency, fractionDigits: 0 })} hint={query.category ? `Category: ${query.category}` : "All categories"} />
          <StatCard size="md" label="Records" value={data.total.toLocaleString("en")} hint="Matching the filters below" />
          <StatCard size="md" label="Categories used" value={String(data.categories.length)} hint="Across all time" />
        </div>
        <div className="flex items-center gap-3 rounded-xl border bg-white p-4 shadow-card">
          <UrlSearch initial={query.q} label="Search expenses" placeholder="Search description or category…" />
          <UrlSelect param="category" label="Category" value={query.category || "all"} defaultValue="all" width={170} options={[{ value: "all", label: "All categories" }, ...data.categories.map((c) => ({ value: c, label: c }))]} />
          <UrlSelect param="range" label="Period" value={query.range} defaultValue="30" width={150} options={Object.entries(rangeLabel).map(([value, label]) => ({ value, label }))} />
          {data.branches.length > 1 ? <UrlSelect param="branch" label="Branch" value={data.selectedBranch || "all"} defaultValue="all" width={170} options={[{ value: "all", label: "All branches" }, ...data.branches.map((b) => ({ value: b.id, label: b.name }))]} /> : null}
        </div>
        <TableShell>
          <Table>
            <TableHeader>
              <TableRow><TableHead className="px-6">Date</TableHead><TableHead>Category</TableHead><TableHead>Description</TableHead><TableHead>Branch</TableHead><TableHead>Paid by</TableHead><TableHead className="text-right">Amount</TableHead><TableHead className="w-12"><span className="sr-only">Actions</span></TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {data.rows.length === 0 ? (
                <TableRow><TableCell colSpan={7}><EmptyState title="No expenses found" description="Record rent, stock purchases, wages and other costs to see your real profit." className="py-14" /></TableCell></TableRow>
              ) : data.rows.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="whitespace-nowrap px-6 text-xs text-muted-foreground">{day(e.date)}</TableCell>
                  <TableCell><Badge tone="neutral">{e.category}</Badge></TableCell>
                  <TableCell className="max-w-[300px]"><p className="truncate font-medium">{e.description}</p>{e.supplier ? <p className="text-xs text-muted-foreground">{e.supplier}</p> : null}</TableCell>
                  <TableCell className="text-muted-foreground">{e.branch ?? "Whole business"}</TableCell>
                  <TableCell className="text-muted-foreground">{e.method ? (methodLabel[e.method] ?? e.method) : "—"}</TableCell>
                  <TableCell className="tabular whitespace-nowrap text-right font-medium">{formatMoney(e.amount, { currency: business.currency })}</TableCell>
                  <TableCell><ExpenseRowActions refs={refs} expense={e} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TableFooter><PagedFooter page={query.page} pageSize={PAGE_SIZE} total={data.total} noun="expenses" /></TableFooter>
        </TableShell>
      </main>
    </>
  );
}
