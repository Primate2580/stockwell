import { notFound, redirect } from "next/navigation";
import { AutoRefresh } from "@/components/auto-refresh";
import { PaperBoard } from "@/components/press/paper-board";
import { Topbar, TopbarTitle } from "@/components/layout/topbar";
import { Card } from "@/components/ui/card";
import { getTenant } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { defaultSegment } from "@/server/auth/nav-access";
import { getPaperPage } from "@/server/services/press";
import { isLow } from "@/server/validation/press";

export const metadata = { title: "Paper Stock" };
export const dynamic = "force-dynamic";

const moveLabel = { OPENING: "Opening count", SUPPLY: "Supply received", USAGE: "Used", COUNT: "Recount" } as const;

export default async function Page({ params }: { params: Promise<{ businessSlug: string }> }) {
  const { businessSlug } = await params;
  const { ctx, business } = await getTenant(businessSlug);
  if (business.businessType !== "PRINTING_PRESS") notFound();
  if (!can(ctx, "paper.view")) redirect(`/${businessSlug}/${defaultSegment(ctx, business.businessType)}`);
  const { papers, branches, movements } = await getPaperPage(ctx);
  const low = papers.filter((p) => isLow(p.reams, p.lowAt));
  const when = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: business.timezone });

  return (
    <>
      <Topbar left={<TopbarTitle>Paper Stock</TopbarTitle>} />
      <AutoRefresh />
      <main className="mx-auto max-w-5xl space-y-6 p-6">
        {low.length ? (
          <div role="status" className="rounded-lg bg-warning-bg px-4 py-3 text-[13px] text-warning-fg">
            <strong>{low.length} paper {low.length === 1 ? "type is" : "types are"} running low:</strong> {low.map((p) => `${p.gsm}gsm ${p.size} at ${p.branch.name} (${p.reams})`).join(", ")}
          </div>
        ) : null}
        <PaperBoard
          slug={business.slug} branches={branches} canManage={can(ctx, "paper.manage")} canCount={can(ctx, "paper.count")}
          papers={papers.map((p) => ({ id: p.id, gsm: p.gsm, size: p.size, label: p.label, reams: p.reams, lowAt: p.lowAt, sheetsPerReam: p.sheetsPerReam, branchName: p.branch.name }))}
        />
        {movements.length ? (
          <section>
            <h2 className="mb-2 font-display text-lg font-medium">Recent changes</h2>
            <Card className="divide-y">
              {movements.map((m) => (
                <div key={m.id} className="flex justify-between gap-4 px-5 py-2.5 text-[13px]">
                  <span>{moveLabel[m.type]}: {m.paper.gsm}gsm {m.paper.size} {m.paper.label}{m.note ? <span className="text-muted-foreground"> ({m.note})</span> : null}</span>
                  <span className="tabular shrink-0 text-muted-foreground">{m.delta > 0 ? "+" : ""}{m.delta}, now {m.after}. {when.format(m.createdAt)}</span>
                </div>
              ))}
            </Card>
          </section>
        ) : null}
      </main>
    </>
  );
}
