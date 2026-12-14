import { redirect } from "next/navigation";
import { AddSupplierButton, SupplierRowActions } from "@/components/directory/supplier-forms";
import { UrlSearch, UrlSelect } from "@/components/directory/url-controls";
import { PagedFooter } from "@/components/inventory/inventory-filters";
import { Topbar, TopbarTitle } from "@/components/layout/topbar";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow, TableShell } from "@/components/ui/table";
import { PAGE_SIZE } from "@/lib/inventory";
import { getTenant } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { defaultSegment } from "@/server/auth/nav-access";
import { getSuppliers } from "@/server/services/directory";
import { parseSupplierQuery } from "@/server/validation/directory";

export const metadata = { title: "Suppliers" };
export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ businessSlug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { businessSlug } = await params;
  const { ctx, business } = await getTenant(businessSlug);
  if (!can(ctx, "suppliers.manage")) redirect(`/${businessSlug}/${defaultSegment(ctx)}`);
  const query = parseSupplierQuery(await searchParams);
  const { rows, total } = await getSuppliers(ctx, query);

  return (
    <>
      <Topbar left={<TopbarTitle>Suppliers</TopbarTitle>} right={<AddSupplierButton slug={business.slug} />} />
      <main className="space-y-4 p-6">
        <div className="flex items-center gap-3 rounded-xl border bg-white p-4 shadow-card">
          <UrlSearch initial={query.q} label="Search suppliers" placeholder="Search by name, contact, phone or email…" />
          <UrlSelect param="status" label="Status" value={query.status} defaultValue="active" options={[{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }, { value: "all", label: "All suppliers" }]} />
        </div>
        <TableShell>
          <Table>
            <TableHeader>
              <TableRow><TableHead className="px-6">Supplier</TableHead><TableHead>Contact</TableHead><TableHead>Address</TableHead><TableHead className="text-right">Products</TableHead><TableHead>Status</TableHead><TableHead className="w-12"><span className="sr-only">Actions</span></TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow><TableCell colSpan={6}><EmptyState title="No suppliers found" description="Add the businesses you buy stock from, then link them to products." className="py-14" /></TableCell></TableRow>
              ) : rows.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="px-6"><p className="font-medium">{s.name}</p>{s.contactName ? <p className="text-xs text-muted-foreground">{s.contactName}</p> : null}</TableCell>
                  <TableCell><p>{s.phone ?? "—"}</p><p className="text-xs text-muted-foreground">{s.email ?? ""}</p></TableCell>
                  <TableCell className="max-w-[240px] truncate text-muted-foreground">{s.address ?? "—"}</TableCell>
                  <TableCell className="tabular text-right">{s.products}</TableCell>
                  <TableCell><Badge tone={s.isActive ? "success" : "neutral"}>{s.isActive ? "Active" : "Inactive"}</Badge></TableCell>
                  <TableCell><SupplierRowActions slug={business.slug} supplier={s} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TableFooter><PagedFooter page={query.page} pageSize={PAGE_SIZE} total={total} noun="suppliers" /></TableFooter>
        </TableShell>
      </main>
    </>
  );
}
