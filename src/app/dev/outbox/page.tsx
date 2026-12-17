import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dev outbox" };

/**
 * Development only (the /dev layout returns 404 in production). Shows every email the simulated
 * provider "sent", including verification and reset codes. Nothing here left your machine.
 */
export default async function Page() {
  if (env().EMAIL_PROVIDER !== "simulated") notFound(); // real email is on: there is no outbox
  const emails = await db.outboxEmail.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-8">
      <header>
        <h1 className="text-2xl font-medium">Simulated outbox</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Emails are not delivered in development; they are stored here instead. Refresh this page after requesting a code. Showing the latest {emails.length}.
        </p>
      </header>
      {emails.length === 0 ? <p className="rounded-xl border bg-surface p-6 text-sm text-muted-foreground">Nothing yet. Sign up or request a password reset to create one.</p> : null}
      <ul className="space-y-3">
        {emails.map((m) => (
          <li key={m.id} className="rounded-xl border bg-white p-4 shadow-card">
            <div className="flex items-center justify-between gap-4 text-xs text-muted-foreground">
              <span>To <strong className="text-foreground">{m.toEmail}</strong></span>
              <span><span className="rounded-pill bg-muted px-2 py-0.5">{m.kind}</span> · {m.createdAt.toISOString().replace("T", " ").slice(0, 19)} UTC</span>
            </div>
            <p className="mt-2 text-sm font-semibold">{m.subject}</p>
            <pre className="mt-2 whitespace-pre-wrap font-sans text-[13px] leading-5 text-muted-foreground">{m.body}</pre>
          </li>
        ))}
      </ul>
    </main>
  );
}
