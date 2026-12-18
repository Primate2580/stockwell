"use client";
import { ActionForm, LabeledInput, LabeledSelect } from "@/components/action-form";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { addPaperAction, movePaperAction, updatePaperAction } from "@/app/(app)/[businessSlug]/press-actions";
import { isLow } from "@/server/validation/press";

export type PaperRow = { id: string; gsm: number; size: string; label: string; reams: number; lowAt: number; sheetsPerReam: number; branchName: string };

export function PaperBoard({ slug, papers, branches, canManage, canCount }: { slug: string; papers: PaperRow[]; branches: { id: string; name: string }[]; canManage: boolean; canCount: boolean }) {
  const types = [...(canCount ? [{ value: "COUNT", label: "I counted" }, { value: "USAGE", label: "Used" }] : []), ...(canManage ? [{ value: "SUPPLY", label: "New supply" }] : [])];
  const weights = [...new Set(papers.map((p) => p.gsm))];

  return (
    <div className="space-y-6">
      {weights.map((gsm) => (
        <section key={gsm} aria-label={`${gsm} gsm`}>
          <h2 className="mb-2 font-display text-lg font-medium">{gsm} gsm</h2>
          <Card className="divide-y">
            {papers.filter((p) => p.gsm === gsm).map((p) => (
              <div key={p.id} className="grid grid-cols-[1fr_130px_auto] items-center gap-4 px-5 py-4">
                <div>
                  <p className="text-sm font-semibold">{p.size}{p.label ? ` · ${p.label}` : ""}</p>
                  <p className="text-xs text-muted-foreground">{p.branchName}. Warns at {p.lowAt} reams.</p>
                </div>
                <div>
                  <p className="tabular font-display text-2xl font-medium leading-none">{p.reams.toLocaleString()}</p>
                  <p className="mt-1 text-xs text-muted-foreground">reams</p>
                  {isLow(p.reams, p.lowAt) ? <Badge tone="warning" size="sm" className="mt-1">{p.reams === 0 ? "Out of stock" : "Low"}</Badge> : null}
                </div>
                <div className="space-y-2">
                  {types.length ? (
                    <ActionForm action={(v) => movePaperAction(slug, { ...v, paperId: p.id })} submit="Record">
                      <LabeledSelect label="What happened" name="type" options={types} />
                      <LabeledInput label="Reams" name="quantity" type="number" min={0} required className="w-24" />
                      <LabeledInput label="Note" name="note" maxLength={200} className="w-40" />
                    </ActionForm>
                  ) : null}
                  {canManage ? (
                    <details className="text-xs">
                      <summary className="cursor-pointer text-muted-foreground">Warning level</summary>
                      <ActionForm className="mt-2" action={(v) => updatePaperAction(slug, { paperId: p.id, lowAt: v.lowAt, isActive: v.intent !== "remove" })} submit="Save" variant="outline">
                        <LabeledInput label="Warn at" name="lowAt" type="number" min={0} defaultValue={p.lowAt} className="w-24" />
                        <button type="submit" name="intent" value="remove" className="pb-2 text-xs text-danger-fg underline">Stop tracking</button>
                      </ActionForm>
                    </details>
                  ) : null}
                </div>
              </div>
            ))}
          </Card>
        </section>
      ))}

      {canManage ? (
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Add a paper type</h2>
          <ActionForm action={(v) => addPaperAction(slug, v)} submit="Add paper" success="Added.">
            <LabeledSelect label="Outlet" name="branchId" options={branches.map((b) => ({ value: b.id, label: b.name }))} />
            <LabeledInput label="Weight (gsm)" name="gsm" type="number" min={20} max={1000} required className="w-28" />
            <LabeledInput label="Sheet size" name="size" defaultValue="A4" required className="w-28" />
            <LabeledInput label="Type (optional)" name="label" placeholder="Bond" className="w-36" />
            <LabeledInput label="Reams on hand" name="reams" type="number" min={0} required className="w-28" />
            <LabeledInput label="Warn me at" name="lowAt" type="number" min={0} defaultValue={10} required className="w-24" />
          </ActionForm>
        </Card>
      ) : null}
    </div>
  );
}
