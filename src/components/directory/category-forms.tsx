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
import { categorySchema } from "@/server/validation/directory";
import type { CategoryRow } from "@/server/repositories/directory";
import { deleteCategoryAction, saveCategoryAction } from "@/app/(app)/[businessSlug]/directory-actions";
import { ConfirmDialog } from "./confirm-dialog";
import { RowMenu } from "./row-menu";

function CategoryDialog({ slug, category, open, onClose }: { slug: string; category: CategoryRow | null; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [formError, setFormError] = React.useState<string | null>(null);
  const { register, handleSubmit, setError, reset, formState: { errors, isSubmitting } } = useZodForm(categorySchema, { defaultValues: { name: category?.name ?? "" } });
  React.useEffect(() => { if (open) { reset({ name: category?.name ?? "" }); setFormError(null); } }, [open, category, reset]);
  const onSubmit = handleSubmit(async (v) => {
    setFormError(null);
    const r = await saveCategoryAction(slug, category?.id ?? null, v);
    if (r.ok) { onClose(); router.refresh(); return; }
    applyFieldErrors(r.fieldErrors, (n, m) => setError(n as never, { message: m }));
    setFormError(r.message ?? "Could not save the category.");
  });
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent>
        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <DialogHeader><DialogTitle>{category ? "Rename category" : "Add category"}</DialogTitle><DialogDescription>Categories group products in Inventory and the point of sale.</DialogDescription></DialogHeader>
          <Field label="Category name" htmlFor="cat-name" error={errors.name?.message}><Input id="cat-name" autoComplete="off" aria-invalid={!!errors.name} {...register("name")} /></Field>
          {formError ? <FormMessage>{formError}</FormMessage> : null}
          <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="submit" loading={isSubmitting}>{category ? "Save" : "Add category"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddCategoryButton({ slug }: { slug: string }) {
  const [open, setOpen] = React.useState(false);
  return (<><Button size="md" onClick={() => setOpen(true)}><Plus />Add category</Button><CategoryDialog slug={slug} category={null} open={open} onClose={() => setOpen(false)} /></>);
}

export function CategoryRowActions({ slug, category }: { slug: string; category: CategoryRow }) {
  const [edit, setEdit] = React.useState(false);
  const [del, setDel] = React.useState(false);
  return (
    <>
      <RowMenu label={`Actions for ${category.name}`} items={[
        { label: "Rename", icon: <Pencil className="h-4 w-4" />, onSelect: () => setEdit(true) },
        { label: "Delete", icon: <Trash2 className="h-4 w-4" />, onSelect: () => setDel(true), danger: true, separatorBefore: true },
      ]} />
      <CategoryDialog slug={slug} category={category} open={edit} onClose={() => setEdit(false)} />
      <ConfirmDialog open={del} onClose={() => setDel(false)} title={`Delete ${category.name}?`} description="Only empty categories can be deleted." confirmLabel="Delete category" action={() => deleteCategoryAction(slug, category.id)} />
    </>
  );
}
