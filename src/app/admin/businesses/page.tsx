import Link from "next/link";
import { LabeledInput, LabeledSelect } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { planFor } from "@/config/plans";
import { listBusinesses } from "@/server/services/platform";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; kind?: string }> }) {
  const { q = "", kind = "all" } = await searchParams;
  const rows = await listBusinesses(q, kind);
  return (
    <>
      <form className="flex items-end gap-3">
        <LabeledInput label="Name" name="q" defaultValue={q} className="w-64" />
        <LabeledSelect label="Kind" name="kind" defaultValue={kind} options={[{ value: "all", label: "All" }, { value: "store", label: "Warehouses & stores" }, { value: "press", label: "Printing presses" }]} />
        <Button type="submit" variant="outline">Search</Button>
      </form>
      <Card>
        <table className="w-full text-left text-[13px]">
          <thead className="border-b bg-surface text-xs text-muted-foreground"><tr>{["Business", "Kind", "Owner", "Outlets", "Plan", "Status"].map((h) => <th key={h} className="px-4 py-3 font-normal">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b.id} className="border-b last:border-0">
                <td className="px-4 py-3 font-medium"><Link className="text-brand hover:underline" href={`/admin/businesses/${b.id}`}>{b.name}</Link></td>
                <td className="px-4 py-3">{b.businessType === "PRINTING_PRESS" ? "Press" : "Warehouse / store"}</td>
                <td className="px-4 py-3">{b.memberships[0]?.user.email}</td>
                <td className="px-4 py-3">{b._count.branches}</td>
                <td className="px-4 py-3">{b.subscription ? (b.subscription.status === "TRIAL" ? "Trial" : planFor(b.subscription.plan).name) : "None"}</td>
                <td className="px-4 py-3">{b.access.reason === "suspended" ? "Suspended" : b.access.locked ? "Lapsed" : "Open"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length ? null : <p className="p-5 text-[13px] text-muted-foreground">No business matches.</p>}
      </Card>
    </>
  );
}
