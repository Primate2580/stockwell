import { Card } from "@/components/ui/card";
import { formatMoney, toMinor } from "@/lib/money";
import { getPlatformOverview } from "@/server/services/platform";

export default async function Page() {
  const o = await getPlatformOverview();
  const figures: [string, string][] = [
    ["Businesses", String(o.businesses)], ["Warehouses & stores", String(o.businesses - o.presses)], ["Printing presses", String(o.presses)],
    ["Paying", String(o.paid)], ["On free trial", String(o.trials)], ["Requests waiting", String(o.openTickets)],
    ["Product units held", o.units.toLocaleString()], ["Paper reams held", o.reams.toLocaleString()],
    ...(o.revenue !== null ? [["Subscription revenue", formatMoney(toMinor(o.revenue))] as [string, string]] : []),
  ];
  return (
    <>
      <div className="grid grid-cols-3 gap-4">
        {figures.map(([label, value]) => <Card key={label} className="p-5"><p className="text-xs text-muted-foreground">{label}</p><p className="tabular mt-1 font-display text-2xl font-medium">{value}</p></Card>)}
      </div>
      <section>
        <h2 className="mb-2 font-display text-lg font-medium">Enquiries from the website</h2>
        <Card className="divide-y">
          {o.contacts.length ? o.contacts.map((c) => <p key={c.id} className="px-5 py-3 text-[13px]"><strong>{c.fullName}</strong>, <a className="text-brand" href={`mailto:${c.email}`}>{c.email}</a>: {c.businessInfo}. {c.message}</p>) : <p className="px-5 py-3 text-[13px] text-muted-foreground">None yet.</p>}
        </Card>
      </section>
    </>
  );
}
