import { redirect } from "next/navigation";
import { Topbar, TopbarTitle } from "@/components/layout/topbar";
import { MessageComposer } from "@/components/message-composer";
import { Card } from "@/components/ui/card";
import { getTenant } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { getMessagesPage, MAX_RECIPIENTS } from "@/server/services/messages";

export const metadata = { title: "Messages" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ businessSlug: string }> }) {
  const { businessSlug } = await params;
  const { ctx, business } = await getTenant(businessSlug);
  if (!can(ctx, "messages.send")) redirect(`/${businessSlug}`);
  const { customers, staff, history } = await getMessagesPage(ctx);
  const when = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: business.timezone });
  return (
    <>
      <Topbar left={<TopbarTitle>Messages</TopbarTitle>} />
      <main className="mx-auto max-w-3xl space-y-6 p-6">
        <Card className="p-5">
          <MessageComposer slug={businessSlug} customers={customers} staff={staff} />
          <p className="mt-3 text-xs text-muted-foreground">Each person gets their own email and replies come to you. Group sends stop at {MAX_RECIPIENTS} people. Only email people who expect to hear from you.</p>
        </Card>
        {history.length ? (
          <Card className="divide-y">
            {history.map((h) => (
              <div key={h.id} className="flex justify-between gap-4 px-5 py-3 text-[13px]">
                <span className="font-medium">{h.subject}</span><span className="shrink-0 text-muted-foreground">{h.sent} sent{h.failed ? `, ${h.failed} failed` : ""}. {when.format(h.createdAt)}</span>
              </div>
            ))}
          </Card>
        ) : null}
      </main>
    </>
  );
}
