import { notFound, redirect } from "next/navigation";
import { AutoRefresh } from "@/components/auto-refresh";
import { Topbar, TopbarTitle } from "@/components/layout/topbar";
import { Reply } from "@/components/support/forms";
import { Thread } from "@/components/support/thread";
import { getTenantAnyState } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { getTicket } from "@/server/services/support";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ businessSlug: string; ticketId: string }> }) {
  const { businessSlug, ticketId } = await params;
  const { ctx, business } = await getTenantAnyState(businessSlug);
  if (!can(ctx, "support.use")) redirect(`/${businessSlug}`);
  const ticket = await getTicket(ctx, ticketId);
  if (!ticket) notFound();
  return (
    <>
      <Topbar left={<TopbarTitle>{ticket.subject}</TopbarTitle>} />
      <AutoRefresh />
      <main className="mx-auto max-w-3xl space-y-4 p-6">
        <Thread messages={ticket.messages} timeZone={business.timezone} />
        <Reply slug={businessSlug} ticketId={ticket.id} />
      </main>
    </>
  );
}
