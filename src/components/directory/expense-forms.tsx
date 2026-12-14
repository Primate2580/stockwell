"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Controller } from "react-hook-form";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormMessage } from "@/components/auth/auth-card";
import { fromMinor } from "@/lib/money";
import { applyFieldErrors } from "@/lib/form-errors";
import { useZodForm } from "@/lib/use-zod-form";
import { expenseSchema, todayIso } from "@/server/validation/directory";
import type { ExpenseView } from "@/server/services/directory";
import { deleteExpenseAction, saveExpenseAction } from "@/app/(app)/[businessSlug]/directory-actions";
import { ConfirmDialog } from "./confirm-dialog";
import { RowMenu } from "./row-menu";

const NONE = "none";
export type ExpenseRefs = { slug: string; branches: { id: string; name: string }[]; suppliers: { id: string; name: string }[]; categories: string[]; defaultBranch: string };
const methods = [{ v: "CASH", l: "Cash" }, { v: "TRANSFER", l: "Bank transfer" }, { v: "CARD", l: "Card" }, { v: "OTHER", l: "Other" }];

const init = (e: ExpenseView | null, branch: string) => ({
  category: e?.category ?? "", description: e?.description ?? "", amount: e ? fromMinor(e.amount).replace(/\.00$/, "") : "", incurredOn: e?.date ?? todayIso(),
  branchId: e?.branchId ?? branch, supplierId: e?.supplierId ?? "", paymentMethod: (e?.method ?? "") as "" | "CASH" | "TRANSFER" | "CARD" | "OTHER",
});

function ExpenseDialog({ refs, expense, open, onClose }: { refs: ExpenseRefs; expense: ExpenseView | null; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [formError, setFormError] = React.useState<string | null>(null);
  const { register, control, handleSubmit, setError, reset, formState: { errors, isSubmitting } } = useZodForm(expenseSchema, { defaultValues: init(expense, refs.defaultBranch) });
  React.useEffect(() => { if (open) { reset(init(expense, refs.defaultBranch)); setFormError(null); } }, [open, expense, refs.defaultBranch, reset]);

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    const r = await saveExpenseAction(refs.slug, expense?.id ?? null, v);
    if (r.ok) { onClose(); router.refresh(); return; }
    applyFieldErrors(r.fieldErrors, (n, m) => setError(n as never, { message: m }));
    setFormError(r.message ?? "Could not save the expense.");
  });

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent>
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <DialogHeader><DialogTitle>{expense ? "Edit expense" : "Record expense"}</DialogTitle><DialogDescription>Expenses reduce the estimated profit shown on the Overview.</DialogDescription></DialogHeader>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Category" htmlFor="x-cat" error={errors.category?.message} hint="Pick one or type a new name">
              <Input id="x-cat" list="expense-categories" autoComplete="off" aria-invalid={!!errors.category} {...register("category")} />
              <datalist id="expense-categories">{refs.categories.map((c) => <option key={c} value={c} />)}</datalist>
            </Field>
            <Field label="Date" htmlFor="x-date" error={errors.incurredOn?.message}><Input id="x-date" type="date" max={todayIso()} {...register("incurredOn")} /></Field>
          </div>
          <Field label="Description" htmlFor="x-desc" error={errors.description?.message}><Input id="x-desc" autoComplete="off" aria-invalid={!!errors.description} {...register("description")} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Amount" htmlFor="x-amt" error={errors.amount?.message}><Input id="x-amt" inputMode="decimal" placeholder="0" aria-invalid={!!errors.amount} {...register("amount")} /></Field>
            <Controller control={control} name="paymentMethod" render={({ field }) => (
              <Field label="Paid by" error={errors.paymentMethod?.message}>
                <Select value={field.value || NONE} onValueChange={(v) => field.onChange(v === NONE ? "" : v)}>
                  <SelectTrigger aria-label="Paid by"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value={NONE}>Not recorded</SelectItem>{methods.map((m) => <SelectItem key={m.v} value={m.v}>{m.l}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
            )} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Controller control={control} name="branchId" render={({ field }) => (
              <Field label="Branch" error={errors.branchId?.message}>
                <Select value={field.value || NONE} onValueChange={(v) => field.onChange(v === NONE ? "" : v)}>
                  <SelectTrigger aria-label="Branch"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value={NONE}>Whole business</SelectItem>{refs.branches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
            )} />
            <Controller control={control} name="supplierId" render={({ field }) => (
              <Field label="Supplier" error={errors.supplierId?.message}>
                <Select value={field.value || NONE} onValueChange={(v) => field.onChange(v === NONE ? "" : v)}>
                  <SelectTrigger aria-label="Supplier"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value={NONE}>No supplier</SelectItem>{refs.suppliers.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
            )} />
          </div>
          {formError ? <FormMessage>{formError}</FormMessage> : null}
          <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" loading={isSubmitting}>{expense ? "Save changes" : "Record expense"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddExpenseButton({ refs }: { refs: ExpenseRefs }) {
  const [open, setOpen] = React.useState(false);
  return (<><Button size="md" onClick={() => setOpen(true)}><Plus />Record expense</Button><ExpenseDialog refs={refs} expense={null} open={open} onClose={() => setOpen(false)} /></>);
}

export function ExpenseRowActions({ refs, expense }: { refs: ExpenseRefs; expense: ExpenseView }) {
  const [edit, setEdit] = React.useState(false);
  const [del, setDel] = React.useState(false);
  return (
    <>
      <RowMenu label={`Actions for ${expense.description}`} items={[
        { label: "Edit expense", icon: <Pencil className="h-4 w-4" />, onSelect: () => setEdit(true) },
        { label: "Delete expense", icon: <Trash2 className="h-4 w-4" />, onSelect: () => setDel(true), danger: true, separatorBefore: true },
      ]} />
      <ExpenseDialog refs={refs} expense={expense} open={edit} onClose={() => setEdit(false)} />
      <ConfirmDialog open={del} onClose={() => setDel(false)} title="Delete this expense?" description="It will no longer count towards your expenses or profit. The deletion is kept in the audit log." confirmLabel="Delete expense" action={() => deleteExpenseAction(refs.slug, expense.id)} />
    </>
  );
}
