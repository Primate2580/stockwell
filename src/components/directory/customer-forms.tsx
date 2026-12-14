"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { FormMessage } from "@/components/auth/auth-card";
import { applyFieldErrors } from "@/lib/form-errors";
import { useZodForm } from "@/lib/use-zod-form";
import { customerSchema } from "@/server/validation/directory";
import type { CustomerView } from "@/server/services/directory";
import { deleteCustomerAction, saveCustomerAction } from "@/app/(app)/[businessSlug]/directory-actions";
import { ConfirmDialog } from "./confirm-dialog";
import { RowMenu } from "./row-menu";

function CustomerDialog({ slug, customer, open, onClose }: { slug: string; customer: CustomerView | null; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [formError, setFormError] = React.useState<string | null>(null);
  const { register, handleSubmit, setError, reset, formState: { errors, isSubmitting } } = useZodForm(customerSchema, {
    defaultValues: { name: customer?.name ?? "", phone: customer?.phone ?? "", email: customer?.email ?? "", city: customer?.city ?? "", notes: customer?.notes ?? "" },
  });
  React.useEffect(() => { if (open) { reset({ name: customer?.name ?? "", phone: customer?.phone ?? "", email: customer?.email ?? "", city: customer?.city ?? "", notes: customer?.notes ?? "" }); setFormError(null); } }, [open, customer, reset]);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const r = await saveCustomerAction(slug, customer?.id ?? null, values);
    if (r.ok) { onClose(); router.refresh(); return; }
    applyFieldErrors(r.fieldErrors, (n, m) => setError(n as never, { message: m }));
    setFormError(r.message ?? "Could not save the customer.");
  });

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent>
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <DialogHeader><DialogTitle>{customer ? "Edit customer" : "Add customer"}</DialogTitle><DialogDescription>Customers can be picked at the point of sale to keep their purchase history.</DialogDescription></DialogHeader>
          <Field label="Full name" htmlFor="c-name" error={errors.name?.message}><Input id="c-name" autoComplete="off" aria-invalid={!!errors.name} {...register("name")} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Phone" htmlFor="c-phone" error={errors.phone?.message}><Input id="c-phone" inputMode="tel" autoComplete="off" {...register("phone")} /></Field>
            <Field label="Email" htmlFor="c-email" error={errors.email?.message}><Input id="c-email" type="email" autoComplete="off" {...register("email")} /></Field>
          </div>
          <Field label="City / area" htmlFor="c-city" error={errors.city?.message}><Input id="c-city" autoComplete="off" {...register("city")} /></Field>
          <Field label="Notes (optional)" htmlFor="c-notes" error={errors.notes?.message}><Input id="c-notes" autoComplete="off" {...register("notes")} /></Field>
          {formError ? <FormMessage>{formError}</FormMessage> : null}
          <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" loading={isSubmitting}>{customer ? "Save changes" : "Add customer"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddCustomerButton({ slug }: { slug: string }) {
  const [open, setOpen] = React.useState(false);
  return (<><Button size="md" onClick={() => setOpen(true)}><Plus />Add customer</Button><CustomerDialog slug={slug} customer={null} open={open} onClose={() => setOpen(false)} /></>);
}

export function CustomerRowActions({ slug, customer, canManage }: { slug: string; customer: CustomerView; canManage: boolean }) {
  const [edit, setEdit] = React.useState(false);
  const [del, setDel] = React.useState(false);
  if (!canManage) return null;
  return (
    <>
      <RowMenu label={`Actions for ${customer.name}`} items={[
        { label: "Edit customer", icon: <Pencil className="h-4 w-4" />, onSelect: () => setEdit(true) },
        { label: "Delete customer", icon: <Trash2 className="h-4 w-4" />, onSelect: () => setDel(true), danger: true, separatorBefore: true },
      ]} />
      <CustomerDialog slug={slug} customer={customer} open={edit} onClose={() => setEdit(false)} />
      <ConfirmDialog open={del} onClose={() => setDel(false)} title={`Delete ${customer.name}?`} description="This removes the customer record. Customers who have bought something cannot be deleted." confirmLabel="Delete customer" action={() => deleteCustomerAction(slug, customer.id)} />
    </>
  );
}
