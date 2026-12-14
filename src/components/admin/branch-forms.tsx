"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Power } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { FormMessage } from "@/components/auth/auth-card";
import { ConfirmDialog } from "@/components/directory/confirm-dialog";
import { RowMenu } from "@/components/directory/row-menu";
import { applyFieldErrors } from "@/lib/form-errors";
import { useZodForm } from "@/lib/use-zod-form";
import { branchCode } from "@/lib/slug";
import { branchFormSchema } from "@/server/validation/admin";
import type { BranchAdminView } from "@/server/services/admin";
import { saveBranchAction, toggleBranchAction } from "@/app/(app)/[businessSlug]/admin-actions";

const values = (b: BranchAdminView | null) => ({ name: b?.name ?? "", code: b?.code ?? "", city: b?.city ?? "", state: b?.state ?? "", address: b?.address ?? "", phone: b?.phone ?? "" });

function BranchDialog({ slug, branch, open, onClose }: { slug: string; branch: BranchAdminView | null; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [formError, setFormError] = React.useState<string | null>(null);
  const { register, handleSubmit, setError, setValue, getValues, reset, formState: { errors, isSubmitting } } = useZodForm(branchFormSchema, { defaultValues: values(branch) });
  React.useEffect(() => { if (open) { reset(values(branch)); setFormError(null); } }, [open, branch, reset]);

  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    const r = await saveBranchAction(slug, branch?.id ?? null, v);
    if (r.ok) { onClose(); router.refresh(); return; }
    applyFieldErrors(r.fieldErrors, (n, m) => setError(n as never, { message: m }));
    setFormError(r.message ?? "Could not save the branch.");
  });

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent>
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <DialogHeader><DialogTitle>{branch ? "Edit branch" : "Add branch"}</DialogTitle><DialogDescription>Each branch keeps its own stock and sales. The code appears on stock records.</DialogDescription></DialogHeader>
          <div className="grid grid-cols-[1fr_120px] gap-4">
            <Field label="Branch name" htmlFor="b-name" error={errors.name?.message}>
              <Input id="b-name" autoComplete="off" aria-invalid={!!errors.name} {...register("name", { onBlur: () => { if (!branch && !getValues("code")) setValue("code", branchCode(getValues("name"), "")); } })} />
            </Field>
            <Field label="Code" htmlFor="b-code" error={errors.code?.message}><Input id="b-code" autoComplete="off" className="font-mono uppercase" maxLength={8} aria-invalid={!!errors.code} {...register("code")} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="City" htmlFor="b-city" error={errors.city?.message}><Input id="b-city" autoComplete="off" {...register("city")} /></Field>
            <Field label="State" htmlFor="b-state" error={errors.state?.message}><Input id="b-state" autoComplete="off" {...register("state")} /></Field>
          </div>
          <Field label="Address" htmlFor="b-address" error={errors.address?.message}><Input id="b-address" autoComplete="off" {...register("address")} /></Field>
          <Field label="Phone" htmlFor="b-phone" error={errors.phone?.message}><Input id="b-phone" inputMode="tel" autoComplete="off" {...register("phone")} /></Field>
          {formError ? <FormMessage>{formError}</FormMessage> : null}
          <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" loading={isSubmitting}>{branch ? "Save changes" : "Add branch"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddBranchButton({ slug }: { slug: string }) {
  const [open, setOpen] = React.useState(false);
  return (<><Button size="md" onClick={() => setOpen(true)}><Plus />Add branch</Button><BranchDialog slug={slug} branch={null} open={open} onClose={() => setOpen(false)} /></>);
}

export function BranchRowActions({ slug, branch }: { slug: string; branch: BranchAdminView }) {
  const [edit, setEdit] = React.useState(false);
  const [toggle, setToggle] = React.useState(false);
  return (
    <>
      <RowMenu label={`Actions for ${branch.name}`} items={[
        { label: "Edit branch", icon: <Pencil className="h-4 w-4" />, onSelect: () => setEdit(true) },
        ...(branch.isHeadquarters ? [] : [{ label: branch.isActive ? "Deactivate" : "Reactivate", icon: <Power className="h-4 w-4" />, onSelect: () => setToggle(true), danger: branch.isActive, separatorBefore: true }]),
      ]} />
      <BranchDialog slug={slug} branch={branch} open={edit} onClose={() => setEdit(false)} />
      <ConfirmDialog
        open={toggle} onClose={() => setToggle(false)} danger={branch.isActive}
        title={`${branch.isActive ? "Deactivate" : "Reactivate"} ${branch.name}?`}
        description={branch.isActive ? "The branch disappears from the point of sale and stock pick-lists. It must hold no stock. Its past sales stay in your reports." : "The branch becomes available for sales and stock again."}
        confirmLabel={branch.isActive ? "Deactivate branch" : "Reactivate branch"} action={() => toggleBranchAction(slug, branch.id, !branch.isActive)}
      />
    </>
  );
}
