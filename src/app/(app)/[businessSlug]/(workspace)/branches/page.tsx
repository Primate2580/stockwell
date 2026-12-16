import { redirect } from "next/navigation";
import { AddBranchButton, BranchRowActions } from "@/components/admin/branch-forms";
import { Topbar, TopbarTitle } from "@/components/layout/topbar";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableShell } from "@/components/ui/table";
import { formatMoney } from "@/lib/money";
import { getTenant } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { defaultSegment } from "@/server/auth/nav-access";
import { getBranchesPage } from "@/server/services/admin";

export const metadata = { title: "Branch Management" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ businessSlug: string }> }) {
  const { businessSlug } = await params;
  const { ctx, business } = await getTenant(businessSlug);
  if (!can(ctx, "branches.manage")) redirect(`/${businessSlug}/${defaultSegment(ctx)}`);
  const rows = await getBranchesPage(ctx);
  const money = (m: number) => formatMoney(m, { currency: business.currency, fractionDigits: 0 });

  return (
    <>
      <Topbar left={<TopbarTitle>Branch Management</TopbarTitle>} right={<AddBranchButton slug={business.slug} />} />
      <main className="p-6">
        <TableShell>
          <Table>
            <TableHeader>
              <TableRow><TableHead className="px-6">Branch</TableHead><TableHead>Location</TableHead><TableHead className="text-right">Staff</TableHead><TableHead className="text-right">Stock (units / cost value)</TableHead><TableHead className="text-right">Sales, last 30 days</TableHead><TableHead>Status</TableHead><TableHead className="w-12"><span className="sr-only">Actions</span></TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((b) => (
                <TableRow key={b.id}>
                  <TableCell className="px-6"><p className="flex items-center gap-2 font-medium">{b.name}{b.isHeadquarters ? <Badge tone="mint">Headquarters</Badge> : null}</p><p className="font-mono text-xs text-muted-foreground">{b.code}</p></TableCell>
                  <TableCell className="text-muted-foreground"><p>{[b.city, b.state].filter(Boolean).join(", ") || "—"}</p>{b.phone ? <p className="text-xs">{b.phone}</p> : null}</TableCell>
                  <TableCell className="tabular text-right">{b.staff}</TableCell>
                  <TableCell className="whitespace-nowrap text-right"><p className="tabular font-medium">{b.units.toLocaleString("en")}</p><p className="tabular text-xs text-muted-foreground">{money(b.stockValue)}</p></TableCell>
                  <TableCell className="tabular whitespace-nowrap text-right font-medium">{money(b.sales)}</TableCell>
                  <TableCell><Badge tone={b.isActive ? "success" : "neutral"}>{b.isActive ? "Active" : "Inactive"}</Badge></TableCell>
                  <TableCell><BranchRowActions slug={business.slug} branch={b} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableShell>
      </main>
    </>
  );
}
