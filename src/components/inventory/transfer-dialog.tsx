"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Controller, useFieldArray } from "react-hook-form";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormMessage } from "@/components/auth/auth-card";
import { useZodForm } from "@/lib/use-zod-form";
import { applyFieldErrors } from "@/lib/form-errors";
import { transferSchema } from "@/server/validation/inventory";
import { findVariantsAction, transferStockAction } from "@/app/(app)/[businessSlug]/(workspace)/inventory/actions";
import type { InventoryShared } from "./inventory-provider";

type Hit = { id: string; label: string; sku: string; qty: number };

export function TransferDialog({ open, onClose, shared }: { open: boolean; onClose: () => void; shared: InventoryShared }) {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-xl">{open ? <TransferForm onClose={onClose} shared={shared} /> : null}</DialogContent>
    </Dialog>
  );
}

function TransferForm({ onClose, shared }: { onClose: () => void; shared: InventoryShared }) {
  const router = useRouter();
  const [formError, setFormError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState<string | null>(null);
  const [labels, setLabels] = React.useState<Record<string, { label: string; sku: string; available: number }>>({});
  const [query, setQuery] = React.useState("");
  const [hits, setHits] = React.useState<Hit[]>([]);

  const { register, control, handleSubmit, setError, watch, formState: { errors, isSubmitting } } = useZodForm(transferSchema, {
    defaultValues: { fromBranchId: shared.selectedBranch ?? shared.branches[0]?.id ?? "", toBranchId: "", note: "", items: [] },
  });
  const { fields, append, remove } = useFieldArray({ control, name: "items", keyName: "_key" });
  const from = watch("fromBranchId");

  React.useEffect(() => {
    const q = query.trim();
    if (q.length < 2 || !from) { setHits([]); return; }
    let cancelled = false;
    const t = setTimeout(async () => {
      const result = await findVariantsAction(shared.slug, from, q);
      if (!cancelled) setHits(result);
    }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [query, from, shared.slug]);

  const add = (h: Hit) => {
    if (fields.some((f) => f.variantId === h.id)) return;
    setLabels((l) => ({ ...l, [h.id]: { label: h.label, sku: h.sku, available: h.qty } }));
    append({ variantId: h.id, quantity: "1" });
    setQuery("");
    setHits([]);
  };

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const result = await transferStockAction(shared.slug, values);
    if (result.ok) { setDone(`Transfer ${result.reference} completed. Stock moved immediately.`); router.refresh(); return; }
    applyFieldErrors(result.fieldErrors, (name, message) => setError(name as never, { message }));
    setFormError(result.message ?? "Could not complete the transfer.");
  });

  if (done) {
    return (
      <>
        <DialogHeader><DialogTitle>Transfer complete</DialogTitle></DialogHeader>
        <FormMessage tone="success">{done}</FormMessage>
        <DialogFooter><Button onClick={onClose}>Done</Button></DialogFooter>
      </>
    );
  }

  const branchSelect = (name: "fromBranchId" | "toBranchId", label: string) => (
    <Controller control={control} name={name} render={({ field }) => (
      <Field label={label} error={errors[name]?.message}>
        <Select value={field.value} onValueChange={field.onChange}>
          <SelectTrigger aria-label={label}><SelectValue placeholder="Choose a branch" /></SelectTrigger>
          <SelectContent>{shared.branches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
        </Select>
      </Field>
    )} />
  );

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>Transfer stock</DialogTitle>
        <DialogDescription>Move stock between branches. The transfer completes immediately and both branches are updated in the stock history.</DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-2 gap-4">{branchSelect("fromBranchId", "From branch")}{branchSelect("toBranchId", "To branch")}</div>

      <div className="space-y-2">
        <Field label="Add products" htmlFor="tr-search" error={typeof errors.items?.message === "string" ? errors.items.message : undefined}>
          <Input id="tr-search" value={query} onChange={(e) => setQuery(e.target.value)} autoComplete="off" placeholder="Search by name, SKU or barcode…" />
        </Field>
        {hits.length > 0 ? (
          <ul className="max-h-40 overflow-y-auto rounded-lg border bg-white p-1 shadow-card" aria-label="Matching products">
            {hits.map((h) => (
              <li key={h.id}>
                <button type="button" onClick={() => add(h)} className="flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-[13px] hover:bg-surface focus-visible:bg-surface focus-visible:outline-hidden">
                  <span className="truncate font-medium">{h.label}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{h.sku} · {h.qty} at source</span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {fields.length > 0 ? (
          <ul className="space-y-2">
            {fields.map((f, i) => {
              const meta = labels[f.variantId];
              return (
                <li key={f._key} className="grid grid-cols-[1fr_96px_auto] items-start gap-3 rounded-lg border bg-surface px-3 py-2.5">
                  <div className="min-w-0 pt-1.5">
                    <p className="truncate text-[13px] font-medium">{meta?.label ?? "Product"}</p>
                    <p className="text-xs text-muted-foreground">{meta?.sku}{meta ? ` · ${meta.available} available at source` : ""}</p>
                    {errors.items?.[i]?.variantId?.message ? <p role="alert" className="text-xs text-danger-fg">{errors.items[i]!.variantId!.message}</p> : null}
                  </div>
                  <Field error={errors.items?.[i]?.quantity?.message}>
                    <Input aria-label={`Quantity for ${meta?.label ?? "product"}`} inputMode="numeric" {...register(`items.${i}.quantity` as const)} />
                  </Field>
                  <Button type="button" variant="ghost" size="icon" onClick={() => remove(i)} aria-label={`Remove ${meta?.label ?? "product"}`}><Trash2 className="h-4 w-4" /></Button>
                </li>
              );
            })}
          </ul>
        ) : <p className="text-xs text-muted-foreground">No products added yet.</p>}
      </div>

      <Field label="Note (optional)" htmlFor="tr-note" error={errors.note?.message}><Input id="tr-note" autoComplete="off" {...register("note")} /></Field>
      {formError ? <FormMessage>{formError}</FormMessage> : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" loading={isSubmitting}>Transfer stock</Button>
      </DialogFooter>
    </form>
  );
}
