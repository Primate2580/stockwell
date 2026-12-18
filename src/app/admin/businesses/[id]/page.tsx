import { notFound } from "next/navigation";
import { ManageBusiness } from "@/components/admin-platform/forms";
import { Card } from "@/components/ui/card";
import { planFor } from "@/config/plans";
import { roleLabels } from "@/config/roles";
import { getBusinessDetail } from "@/server/services/platform";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const data = await getBusinessDetail((await params).id);
  if (!data) notFound();
  const { business: b, levels, papers, isAdmin } = data;
  const press = b.businessType === "PRINTING_PRESS";
  return (
    <>
      <div>
        <h1 className="font-display text-xl font-medium">{b.name}</h1>
        <p className="text-[13px] text-muted-foreground">{press ? "Printing press" : "Warehouse / store"}. {b.subscription ? `${b.subscription.status === "TRIAL" ? "Trial" : planFor(b.subscription.plan).name}, ends ${b.subscription.currentPeriodEnd.toISOString().slice(0, 10)}` : "No subscription"}{b.suspendedAt ? ". Suspended" : ""}.</p>
      </div>
      {isAdmin ? <Card className="p-5"><ManageBusiness businessId={b.id} suspended={!!b.suspendedAt} /></Card> : null}
      <Card className="divide-y">
        <h2 className="px-5 py-3 text-sm font-semibold">Outlets and stock</h2>
        {b.branches.map((branch) => {
          const level = levels.find((l) => l.branchId === branch.id);
          const here = papers.filter((p) => p.branchId === branch.id);
          return (
            <div key={branch.id} className="px-5 py-3 text-[13px]">
              <p className="font-medium">{branch.name}{branch.isActive ? "" : " (inactive)"}</p>
              <p className="text-muted-foreground">{press ? (here.length ? here.map((p) => `${p.gsm}gsm ${p.size}: ${p.reams} reams${p.reams <= p.lowAt ? " (low)" : ""}`).join(", ") : "No paper recorded") : `${(level?._sum.quantity ?? 0).toLocaleString()} units across ${level?._count._all ?? 0} stock lines`}</p>
            </div>
          );
        })}
      </Card>
      <Card className="divide-y">
        <h2 className="px-5 py-3 text-sm font-semibold">People</h2>
        {b.memberships.map((m) => <p key={m.user.email} className="px-5 py-2.5 text-[13px]">{m.user.firstName} {m.user.lastName}, {m.user.email}: {roleLabels[m.role]}{m.status === "ACTIVE" ? "" : " (suspended)"}</p>)}
      </Card>
    </>
  );
}
