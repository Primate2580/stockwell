import { redirect } from "next/navigation";
import { AddCategoryButton, CategoryRowActions } from "@/components/directory/category-forms";
import { Topbar, TopbarTitle } from "@/components/layout/topbar";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableShell } from "@/components/ui/table";
import { getTenant } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { defaultSegment } from "@/server/auth/nav-access";
import { getCategories } from "@/server/services/directory";

export const metadata = { title: "Categories" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ businessSlug: string }> }) {
  const { businessSlug } = await params;
  const { ctx, business } = await getTenant(businessSlug);
  if (!can(ctx, "products.view")) redirect(`/${businessSlug}/${defaultSegment(ctx)}`);
  const rows = await getCategories(ctx);
  const canManage = can(ctx, "products.manage");

  return (
    <>
      <Topbar left={<TopbarTitle>Categories</TopbarTitle>} right={canManage ? <AddCategoryButton slug={business.slug} /> : null} />
      <main className="p-6">
        <TableShell className="max-w-3xl">
          <Table>
            <TableHeader><TableRow><TableHead className="px-6">Category</TableHead><TableHead className="text-right">Products</TableHead><TableHead className="w-12"><span className="sr-only">Actions</span></TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow><TableCell colSpan={3}><EmptyState title="No categories yet" description="Categories group your products in Inventory and at the point of sale." className="py-14" /></TableCell></TableRow>
              ) : rows.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="px-6 font-medium">{c.name}</TableCell>
                  <TableCell className="tabular text-right">{c.products}</TableCell>
                  <TableCell>{canManage ? <CategoryRowActions slug={business.slug} category={c} /> : null}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableShell>
      </main>
    </>
  );
}
