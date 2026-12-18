import Link from "next/link";
import { redirect } from "next/navigation";
import { AutoRefresh } from "@/components/auto-refresh";
import { Topbar, TopbarTitle } from "@/components/layout/topbar";
import { NewTicket } from "@/components/support/forms";
import { ticketStatus } from "@/components/support/thread";
import { Card } from "@/components/ui/card";
import { getTenantAnyState } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { listTickets } from "@/server/services/support";

export const metadata = { title: "Customer Service" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ businessSlug: string }> }) {
  const { businessSlug } = await params;
  const { ctx } = await getTenantAnyState(businessSlug);
  if (!can(ctx, "support.use")) redirect(`/${businessSlug}`);
  const tickets = await listTickets(ctx);
  return (
    <>
      <Topbar left={<TopbarTitle>Customer Service</TopbarTitle>} />
      <AutoRefresh seconds={30} />
      <main className="mx-auto max-w-3xl space-y-6 p-6">
        <Card className="p-5"><h2 className="mb-3 text-sm font-semibold">Ask us for help</h2><NewTicket slug={businessSlug} /></Card>
        {tickets.length ? (
          <Card className="divide-y">
            {tickets.map((t) => (
              <Link key={t.id} href={`/${businessSlug}/support/${t.id}`} className="flex justify-between gap-4 px-5 py-3 text-[13px] hover:bg-surface">
                <span className="font-medium">{t.subject}</span><span className="shrink-0 text-muted-foreground">{ticketStatus[t.status]}</span>
              </Link>
            ))}
          </Card>
        ) : <p className="text-[13px] text-muted-foreground">Your requests and our replies will be listed here.</p>}
      </main>
    </>
  );
}
