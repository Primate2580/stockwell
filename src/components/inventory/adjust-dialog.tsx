"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Controller } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { FormMessage } from "@/components/auth/auth-card";
import { useZodForm } from "@/lib/use-zod-form";
import { applyFieldErrors } from "@/lib/form-errors";
import { adjustmentSchema } from "@/server/validation/inventory";
import type { CatalogRow } from "@/server/services/inventory";
import { adjustStockAction } from "@/app/(app)/[businessSlug]/(workspace)/inventory/actions";
import type { InventoryShared } from "./inventory-provider";

const reasons = [
  { value: "PURCHASE", label: "Stock received" },
  { value: "RETURN", label: "Customer return" },
  { value: "ADJUSTMENT", label: "Stock count correction" },
  { value: "DAMAGE", label: "Damaged or expired" },
] as const;

export function AdjustDialog({ row, onClose, shared }: { row: CatalogRow | null; onClose: () => void; shared: InventoryShared }) {
  return (
    <Dialog open={row !== null} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent>{row ? <AdjustForm key={row.id} row={row} onClose={onClose} shared={shared} /> : null}</DialogContent>
    </Dialog>
  );
}

function AdjustForm({ row, onClose, shared }: { row: CatalogRow; onClose: () => void; shared: InventoryShared }) {
  const router = useRouter();
  const [formError, setFormError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState<string | null>(null);
  const { register, control, handleSubmit, setError, setValue, watch, formState: { errors, isSubmitting } } = useZodForm(adjustmentSchema, {
    defaultValues: { variantId: row.id, branchId: shared.selectedBranch ?? shared.branches[0]?.id ?? "", reason: "PURCHASE", mode: "ADD", quantity: "", note: "" },
  });
  const reason = watch("reason");
  const mode = watch("mode");

  const onReason = (value: (typeof reasons)[number]["value"]) => {
    setValue("reason", value);
    if (value === "PURCHASE" || value === "RETURN") setValue("mode", "ADD");
    if (value === "DAMAGE") setValue("mode", "REMOVE");
  };

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const result = await adjustStockAction(shared.slug, values);
    if (result.ok) {
      setDone(`Stock changed from ${result.before} to ${result.after}.`);
      router.refresh();
      return;
    }
    applyFieldErrors(result.fieldErrors, (name, message) => setError(name as never, { message }));
    setFormError(result.message ?? "Could not adjust the stock.");
  });

  if (done) {
    return (
      <>
        <DialogHeader><DialogTitle>Stock updated</DialogTitle><DialogDescription>{row.name} ({row.sku})</DialogDescription></DialogHeader>
        <FormMessage tone="success">{done}</FormMessage>
        <DialogFooter><Button onClick={onClose}>Done</Button></DialogFooter>
      </>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>Adjust stock</DialogTitle>
        <DialogDescription>{row.name}{row.detail ? ` \u00b7 ${row.detail}` : ""} ({row.sku}). Every change is recorded in Stock History.</DialogDescription>
      </DialogHeader>
      <Controller control={control} name="branchId" render={({ field }) => (
        <Field label="Branch" error={errors.branchId?.message}>
          <Select value={field.value} onValueChange={field.onChange}>
            <SelectTrigger aria-label="Branch"><SelectValue placeholder="Choose a branch" /></SelectTrigger>
            <SelectContent>{shared.branches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
          </Select>
        </Field>
      )} />
      <Field label="Reason" error={errors.reason?.message}>
        <Select value={reason} onValueChange={(v) => onReason(v as (typeof reasons)[number]["value"])}>
          <SelectTrigger aria-label="Reason"><SelectValue /></SelectTrigger>
          <SelectContent>{reasons.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
        </Select>
      </Field>
      {reason === "ADJUSTMENT" ? (
        <Field label="Change" error={errors.mode?.message}>
          <SegmentedControl label="Change type" value={mode} onChange={(v) => setValue("mode", v)} options={[{ value: "ADD", label: "Add" }, { value: "REMOVE", label: "Remove" }, { value: "SET", label: "Set to" }]} />
        </Field>
      ) : null}
      <Field label={mode === "SET" ? "New quantity on hand" : "Quantity"} htmlFor="adj-qty" error={errors.quantity?.message}>
        <Input id="adj-qty" inputMode="numeric" autoComplete="off" aria-invalid={!!errors.quantity} {...register("quantity")} />
      </Field>
      <Field label="Note (optional)" htmlFor="adj-note" error={errors.note?.message}>
        <Input id="adj-note" autoComplete="off" placeholder="e.g. Supplier delivery, counted on shelf" {...register("note")} />
      </Field>
      {formError ? <FormMessage>{formError}</FormMessage> : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" loading={isSubmitting}>Save adjustment</Button>
      </DialogFooter>
    </form>
  );
}
