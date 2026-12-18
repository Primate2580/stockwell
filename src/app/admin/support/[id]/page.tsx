import { notFound } from "next/navigation";
import { Answer } from "@/components/admin-platform/forms";
import { AutoRefresh } from "@/components/auto-refresh";
import { Thread } from "@/components/support/thread";
import { getAnyTicket } from "@/server/services/platform";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const ticket = await getAnyTicket((await params).id);
  if (!ticket) notFound();
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <AutoRefresh />
      <h1 className="font-display text-xl font-medium">{ticket.business.name}: {ticket.subject}</h1>
      <Thread messages={ticket.messages} />
      <Answer ticketId={ticket.id} />
    </div>
  );
}
