import { redirect } from "next/navigation";
import { HistoryTable } from "@/components/pos/history-table";
import { HistoryToolbar } from "@/components/pos/history-toolbar";
import { UrlSelect } from "@/components/directory/url-controls";
import { Topbar, TopbarTitle } from "@/components/layout/topbar";
import { getTenant } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { defaultSegment } from "@/server/auth/nav-access";
import { dashboardRepository } from "@/server/repositories/dashboard";
import { getHistory } from "@/server/services/pos";
import { parseOrderQuery } from "@/server/validation/directory";
import type { HistoryQuery } from "@/server/validation/pos";

export const metadata = { title: "Orders" };
export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ businessSlug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { businessSlug } = await params;
  const { ctx, business } = await getTenant(businessSlug);
  if (!can(ctx, "orders.view")) redirect(`/${businessSlug}/${defaultSegment(ctx)}`);
  const q = parseOrderQuery(await searchParams);
  const branches = await dashboardRepository.branches(ctx.businessId, ctx.branchIds);
  const branch = branches.some((b) => b.id === q.branch) ? q.branch : "";
  const query: HistoryQuery = { tab: "history", q: q.q, status: q.status, page: q.page, branch };
  const { rows, total } = await getHistory(ctx, branch, query);

  return (
    <>
      <Topbar left={<TopbarTitle>Orders</TopbarTitle>} />
      <main className="space-y-4 p-6">
        <div className="flex items-center gap-3">
          <div className="flex-1"><HistoryToolbar query={query} /></div>
          {branches.length > 1 ? <UrlSelect param="branch" label="Branch" value={branch || "all"} defaultValue="all" width={190} options={[{ value: "all", label: "All branches" }, ...branches.map((b) => ({ value: b.id, label: b.name }))]} /> : null}
        </div>
        <HistoryTable rows={rows} total={total} query={query} currency={business.currency} timeZone={business.timezone} slug={business.slug} />
      </main>
    </>
  );
}
