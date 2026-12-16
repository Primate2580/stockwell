import { redirect } from "next/navigation";
import { AddCustomerButton, CustomerRowActions } from "@/components/directory/customer-forms";
import { UrlSearch, UrlSelect } from "@/components/directory/url-controls";
import { PagedFooter } from "@/components/inventory/inventory-filters";
import { Topbar, TopbarTitle } from "@/components/layout/topbar";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow, TableShell } from "@/components/ui/table";
import { PAGE_SIZE } from "@/lib/inventory";
import { formatMoney } from "@/lib/money";
import { getTenant } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { defaultSegment } from "@/server/auth/nav-access";
import { getCustomers } from "@/server/services/directory";
import { parseCustomerQuery } from "@/server/validation/directory";

export const metadata = { title: "Customers" };
export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ businessSlug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { businessSlug } = await params;
  const { ctx, business } = await getTenant(businessSlug);
  if (!can(ctx, "customers.view")) redirect(`/${businessSlug}/${defaultSegment(ctx)}`);
  const query = parseCustomerQuery(await searchParams);
  const { rows, total } = await getCustomers(ctx, query);
  const canManage = can(ctx, "customers.manage");
  const day = (iso: string) => new Intl.DateTimeFormat("en", { timeZone: business.timezone, month: "short", day: "numeric", year: "numeric" }).format(new Date(iso));

  return (
    <>
      <Topbar left={<TopbarTitle>Customers</TopbarTitle>} right={canManage ? <AddCustomerButton slug={business.slug} /> : null} />
      <main className="space-y-4 p-6">
        <div className="flex items-center gap-3 rounded-xl border bg-white p-4 shadow-card">
          <UrlSearch initial={query.q} label="Search customers" placeholder="Search by name, phone, email or city…" />
          <UrlSelect param="sort" label="Sort" value={query.sort} defaultValue="name" options={[{ value: "name", label: "Sort: Name" }, { value: "spent", label: "Top spenders" }, { value: "recent", label: "Recent buyers" }]} />
        </div>
        <TableShell>
          <Table>
            <TableHeader>
              <TableRow><TableHead className="px-6">Customer</TableHead><TableHead>Contact</TableHead><TableHead className="text-right">Purchases</TableHead><TableHead className="text-right">Total spent</TableHead><TableHead>Last purchase</TableHead><TableHead className="w-12"><span className="sr-only">Actions</span></TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow><TableCell colSpan={6}><EmptyState title={query.q ? "No customers match your search" : "No customers yet"} description={query.q ? "Try a different name or phone number." : "Customers you add here, or at the point of sale, appear in this list."} className="py-14" /></TableCell></TableRow>
              ) : rows.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="px-6"><p className="font-medium">{c.name}</p><p className="text-xs text-muted-foreground">{c.city ?? "No city"}</p></TableCell>
                  <TableCell><p className="text-[13px]">{c.phone ?? "—"}</p><p className="text-xs text-muted-foreground">{c.email ?? ""}</p></TableCell>
                  <TableCell className="tabular text-right">{c.orders.toLocaleString("en")}</TableCell>
                  <TableCell className="tabular whitespace-nowrap text-right font-medium">{formatMoney(c.spent, { currency: business.currency, fractionDigits: 0 })}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{c.lastOrderAt ? day(c.lastOrderAt) : "Never"}</TableCell>
                  <TableCell><CustomerRowActions slug={business.slug} customer={c} canManage={canManage} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TableFooter><PagedFooter page={query.page} pageSize={PAGE_SIZE} total={total} noun="customers" /></TableFooter>
        </TableShell>
      </main>
    </>
  );
}
