import { Keyboard, LifeBuoy, ListChecks } from "lucide-react";
import { Topbar, TopbarTitle } from "@/components/layout/topbar";
import { Card } from "@/components/ui/card";
import { resolveBrand } from "@/config/brand";
import { helpFaqs, helpGuides, helpShortcuts } from "@/content/help";
import { getTenant } from "@/server/auth/context";

export const metadata = { title: "Help & Support" };

export default async function Page({ params }: { params: Promise<{ businessSlug: string }> }) {
  const { businessSlug } = await params;
  const { business } = await getTenant(businessSlug);
  const brand = resolveBrand(business);
  return (
    <>
      <Topbar left={<TopbarTitle>Help &amp; Support</TopbarTitle>} />
      <main className="mx-auto max-w-4xl space-y-8 p-6">
        <section aria-labelledby="guides">
          <h2 id="guides" className="mb-3 flex items-center gap-2 font-display text-lg font-medium"><ListChecks className="h-5 w-5 text-brand" aria-hidden />Quick guides</h2>
          <div className="grid grid-cols-2 gap-4">
            {helpGuides.map((g) => (
              <Card key={g.title} className="p-5">
                <h3 className="text-sm font-semibold">{g.title}</h3>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13px] text-muted-foreground">{g.steps.map((s) => <li key={s}>{s}</li>)}</ol>
              </Card>
            ))}
          </div>
        </section>

        <section aria-labelledby="faq">
          <h2 id="faq" className="mb-3 font-display text-lg font-medium">Common questions</h2>
          <Card className="divide-y">
            {helpFaqs.map((f) => (
              <details key={f.q} className="group px-5 py-3.5">
                <summary className="cursor-pointer list-none text-[13.5px] font-medium focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">{f.q}</summary>
                <p className="mt-2 text-[13px] leading-5 text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </Card>
        </section>

        <div className="grid grid-cols-2 gap-4">
          <Card className="p-5">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Keyboard className="h-4 w-4 text-brand" aria-hidden />Keyboard shortcuts</h2>
            <dl className="space-y-2 text-[13px]">{helpShortcuts.map((s) => <div key={s.keys} className="flex items-start justify-between gap-4"><dt className="shrink-0 rounded-md border bg-surface px-2 py-0.5 font-mono text-xs">{s.keys}</dt><dd className="text-right text-muted-foreground">{s.action}</dd></div>)}</dl>
          </Card>
          <Card className="p-5">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold"><LifeBuoy className="h-4 w-4 text-brand" aria-hidden />Contact support</h2>
            <p className="text-[13px] text-muted-foreground">Email <a className="font-medium text-brand hover:underline" href={`mailto:${brand.supportEmail}`}>{brand.supportEmail}</a> and include what you were doing and any message you saw.</p>
          </Card>
        </div>
      </main>
    </>
  );
}
