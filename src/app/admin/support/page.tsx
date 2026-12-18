import Link from "next/link";
import { AutoRefresh } from "@/components/auto-refresh";
import { ticketStatus } from "@/components/support/thread";
import { Card } from "@/components/ui/card";
import { listAllTickets } from "@/server/services/platform";

export default async function Page() {
  const tickets = await listAllTickets();
  return (
    <>
      <AutoRefresh seconds={30} />
      <Card className="divide-y">
        {tickets.length ? tickets.map((t) => (
          <Link key={t.id} href={`/admin/support/${t.id}`} className="flex justify-between gap-4 px-5 py-3 text-[13px] hover:bg-surface">
            <span><strong>{t.business.name}</strong>: {t.subject}</span><span className="shrink-0 text-muted-foreground">{t.status === "OPEN" ? "Needs a reply" : ticketStatus[t.status]}</span>
          </Link>
        )) : <p className="p-5 text-[13px] text-muted-foreground">No customer requests yet.</p>}
      </Card>
    </>
  );
}
