import { redirect } from "next/navigation";
import { InventoryProvider } from "@/components/inventory/inventory-provider";
import { InventoryTopbar } from "@/components/inventory/inventory-topbar";
import { InventoryView } from "@/components/inventory/inventory-view";
import { parseInventoryQuery } from "@/lib/inventory";
import { getTenant } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { defaultSegment } from "@/server/auth/nav-access";
import { getInventoryPage } from "@/server/services/inventory";

export const metadata = { title: "Inventory" };
export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ businessSlug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { businessSlug } = await params;
  const query = parseInventoryQuery(await searchParams);
  const { ctx, business } = await getTenant(businessSlug);
  if (!can(ctx, "products.view")) redirect(`/${businessSlug}/${defaultSegment(ctx)}`);

  const data = await getInventoryPage(ctx, { currency: business.currency }, query);

  const exportParams = new URLSearchParams({ business: business.slug });
  for (const key of ["q", "category", "stock", "sort", "branch"] as const) if (query[key] && query[key] !== "all" && query[key] !== "default") exportParams.set(key, query[key]);

  return (
    <InventoryProvider shared={{ slug: business.slug, currency: business.currency, branches: data.branches, selectedBranch: data.selectedBranch, categories: data.categories, suppliers: data.suppliers }}>
      <InventoryTopbar perms={data.perms} exportHref={`/api/inventory/export?${exportParams.toString()}`} />
      <InventoryView data={data} timeZone={business.timezone} />
    </InventoryProvider>
  );
}
