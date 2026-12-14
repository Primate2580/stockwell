"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Power } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { FormMessage } from "@/components/auth/auth-card";
import { applyFieldErrors } from "@/lib/form-errors";
import { useZodForm } from "@/lib/use-zod-form";
import { supplierSchema } from "@/server/validation/directory";
import type { SupplierRow } from "@/server/repositories/directory";
import { saveSupplierAction, toggleSupplierAction } from "@/app/(app)/[businessSlug]/directory-actions";
import { ConfirmDialog } from "./confirm-dialog";
import { RowMenu } from "./row-menu";

const values = (s: SupplierRow | null) => ({ name: s?.name ?? "", contactName: s?.contactName ?? "", phone: s?.phone ?? "", email: s?.email ?? "", address: s?.address ?? "", notes: s?.notes ?? "" });

function SupplierDialog({ slug, supplier, open, onClose }: { slug: string; supplier: SupplierRow | null; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [formError, setFormError] = React.useState<string | null>(null);
  const { register, handleSubmit, setError, reset, formState: { errors, isSubmitting } } = useZodForm(supplierSchema, { defaultValues: values(supplier) });
  React.useEffect(() => { if (open) { reset(values(supplier)); setFormError(null); } }, [open, supplier, reset]);

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    const r = await saveSupplierAction(slug, supplier?.id ?? null, v);
    if (r.ok) { onClose(); router.refresh(); return; }
    applyFieldErrors(r.fieldErrors, (n, m) => setError(n as never, { message: m }));
    setFormError(r.message ?? "Could not save the supplier.");
  });

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent>
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <DialogHeader><DialogTitle>{supplier ? "Edit supplier" : "Add supplier"}</DialogTitle><DialogDescription>Link suppliers to products so you know who to reorder from.</DialogDescription></DialogHeader>
          <Field label="Supplier name" htmlFor="s-name" error={errors.name?.message}><Input id="s-name" autoComplete="off" aria-invalid={!!errors.name} {...register("name")} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Contact person" htmlFor="s-contact" error={errors.contactName?.message}><Input id="s-contact" autoComplete="off" {...register("contactName")} /></Field>
            <Field label="Phone" htmlFor="s-phone" error={errors.phone?.message}><Input id="s-phone" inputMode="tel" autoComplete="off" {...register("phone")} /></Field>
          </div>
          <Field label="Email" htmlFor="s-email" error={errors.email?.message}><Input id="s-email" type="email" autoComplete="off" {...register("email")} /></Field>
          <Field label="Address" htmlFor="s-address" error={errors.address?.message}><Input id="s-address" autoComplete="off" {...register("address")} /></Field>
          <Field label="Notes (optional)" htmlFor="s-notes" error={errors.notes?.message}><Input id="s-notes" autoComplete="off" {...register("notes")} /></Field>
          {formError ? <FormMessage>{formError}</FormMessage> : null}
          <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" loading={isSubmitting}>{supplier ? "Save changes" : "Add supplier"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddSupplierButton({ slug }: { slug: string }) {
  const [open, setOpen] = React.useState(false);
  return (<><Button size="md" onClick={() => setOpen(true)}><Plus />Add supplier</Button><SupplierDialog slug={slug} supplier={null} open={open} onClose={() => setOpen(false)} /></>);
}

export function SupplierRowActions({ slug, supplier }: { slug: string; supplier: SupplierRow }) {
  const [edit, setEdit] = React.useState(false);
  const [toggle, setToggle] = React.useState(false);
  return (
    <>
      <RowMenu label={`Actions for ${supplier.name}`} items={[
        { label: "Edit supplier", icon: <Pencil className="h-4 w-4" />, onSelect: () => setEdit(true) },
        { label: supplier.isActive ? "Deactivate" : "Reactivate", icon: <Power className="h-4 w-4" />, onSelect: () => setToggle(true), danger: supplier.isActive, separatorBefore: true },
      ]} />
      <SupplierDialog slug={slug} supplier={supplier} open={edit} onClose={() => setEdit(false)} />
      <ConfirmDialog
        open={toggle} onClose={() => setToggle(false)} danger={supplier.isActive}
        title={`${supplier.isActive ? "Deactivate" : "Reactivate"} ${supplier.name}?`}
        description={supplier.isActive ? "The supplier stays on existing products and records but is hidden from new pick-lists." : "The supplier will be available again when adding products and expenses."}
        confirmLabel={supplier.isActive ? "Deactivate" : "Reactivate"} action={() => toggleSupplierAction(slug, supplier.id, !supplier.isActive)}
      />
    </>
  );
}
