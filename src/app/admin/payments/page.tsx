import { Card } from "@/components/ui/card";
import { planFor } from "@/config/plans";
import { formatMoney, toMinor } from "@/lib/money";
import { listSubscriptionPayments } from "@/server/services/platform";

export default async function Page() {
  const payments = await listSubscriptionPayments();
  return (
    <Card className="divide-y">
      {payments.length ? payments.map((p) => (
        <div key={p.id} className="flex justify-between gap-4 px-5 py-3 text-[13px]">
          <span><strong>{p.business.name}</strong>: {planFor(p.plan).name}, {p.interval === "YEARLY" ? "1 year" : "1 month"}{p.isSimulated ? " (simulated)" : ""}</span>
          <span className="tabular shrink-0 text-muted-foreground">{formatMoney(toMinor(p.amount.toString()))}, {p.paidAt!.toISOString().slice(0, 10)}, {p.reference}</span>
        </div>
      )) : <p className="p-5 text-[13px] text-muted-foreground">No subscription payments yet.</p>}
    </Card>
  );
}
