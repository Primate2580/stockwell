import { Card } from "@/components/ui/card";

export function Thread({ messages, timeZone }: { messages: { id: string; authorName: string; fromPlatform: boolean; body: string; createdAt: Date }[]; timeZone?: string }) {
  const when = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: timeZone ?? "Africa/Lagos" });
  return (
    <div className="space-y-3">
      {messages.map((m) => (
        <Card key={m.id} className={m.fromPlatform ? "border-brand p-4" : "p-4"}>
          <p className="text-xs text-muted-foreground"><strong className="text-foreground">{m.authorName}</strong>{m.fromPlatform ? " (customer service)" : ""}, {when.format(m.createdAt)}</p>
          <p className="mt-2 whitespace-pre-wrap text-[13px] leading-5">{m.body}</p>
        </Card>
      ))}
    </div>
  );
}

export const ticketStatus = { OPEN: "Waiting for us", ANSWERED: "Answered", CLOSED: "Closed" } as const;
