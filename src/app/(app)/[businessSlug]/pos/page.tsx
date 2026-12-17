import { redirect } from "next/navigation";
import { PosHeader } from "@/components/pos/pos-header";
import { PosTerminal } from "@/components/pos/pos-terminal";
import { HistoryTable } from "@/components/pos/history-table";
import { HistoryToolbar } from "@/components/pos/history-toolbar";
import { EmptyState } from "@/components/ui/empty-state";
import { resolveBrand } from "@/config/brand";
import { getTenant } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { defaultSegment } from "@/server/auth/nav-access";
import { dashboardRepository } from "@/server/repositories/dashboard";
import { getHistory, getTerminal } from "@/server/services/pos";
import { parseHistoryQuery } from "@/server/validation/pos";

export const metadata = { title: "Point of Sale" };
export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ businessSlug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { businessSlug } = await params;
  const query = parseHistoryQuery(await searchParams);
  const { ctx, business, user } = await getTenant(businessSlug);
  if (business.businessType === "PRINTING_PRESS") redirect(`/${businessSlug}/paper`);
  const canSell = can(ctx, "pos.sell");
  const canHistory = can(ctx, "pos.history");
  const tab = query.tab === "history" ? (canHistory ? "history" : "sale") : canSell ? "sale" : "history";
  if (tab === "sale" && !canSell) redirect(`/${businessSlug}/${defaultSegment(ctx)}`);
  const backHref = can(ctx, "dashboard.view") ? `/${businessSlug}/overview` : `/${businessSlug}`;
  const tillOnly = !can(ctx, "dashboard.view");
  const cashierName = `${user.firstName} ${user.lastName.charAt(0)}.`;

  const branches = await dashboardRepository.branches(ctx.businessId, ctx.branchIds);
  const branch = branches.find((b) => b.id === query.branch) ?? branches[0];
  const header = (
    <PosHeader
      backHref={backHref} title={`${resolveBrand(business).name} POS`} branchId={branch?.id ?? ""} branches={branches}
      cashierName={cashierName} tillOnly={tillOnly} tab={tab} canSell={canSell} canHistory={canHistory}
    />
  );

  if (!branch) {
    return <div className="min-h-screen bg-background">{header}<EmptyState title="No branch available" description="Ask the business owner to give you access to a branch." className="py-24" /></div>;
  }

  if (tab === "history") {
    const history = await getHistory(ctx, branch.id, query);
    return (
      <div className="min-h-screen min-w-[1100px] bg-background">
        {header}
        <main className="mx-auto max-w-[1200px] space-y-4 p-6">
          <HistoryToolbar query={query} />
          <HistoryTable rows={history.rows} total={history.total} query={query} currency={business.currency} timeZone={business.timezone} slug={business.slug} />
        </main>
      </div>
    );
  }

  const terminal = await getTerminal(ctx, cashierName, branch.id);
  return (
    <div className="min-h-screen min-w-[1100px] bg-background">
      {header}
      {terminal ? <PosTerminal data={terminal} slug={business.slug} /> : <EmptyState title="The terminal could not start" description="Reload the page. If this keeps happening, contact support." className="py-24" />}
    </div>
  );
}
