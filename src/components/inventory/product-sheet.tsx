"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Controller, useFieldArray } from "react-hook-form";
import { ImagePlus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetBody, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { FormMessage } from "@/components/auth/auth-card";
import { applyFieldErrors } from "@/lib/form-errors";
import { formatPct } from "@/lib/format";
import { marginPct } from "@/lib/inventory";
import { useZodForm } from "@/lib/use-zod-form";
import { productSchema, type ProductFormInput } from "@/server/validation/inventory";
import type { ProductFormValues } from "@/server/services/inventory";
import { getProductAction, saveProductAction, uploadProductImageAction } from "@/app/(app)/[businessSlug]/(workspace)/inventory/actions";
import { ProductThumb } from "./product-thumb";
import type { InventoryShared } from "./inventory-provider";

const NONE = "none";
const blankVariant = (): ProductFormInput["variants"][number] => ({ name: "Default", sku: "", barcode: "", costPrice: "", sellingPrice: "", minStock: "", openingStock: "" });

export function ProductSheet({ open, productId, onClose, shared }: { open: boolean; productId: string | null; onClose: () => void; shared: InventoryShared }) {
  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent className="max-w-[640px]">{open ? <Loader key={productId ?? "new"} productId={productId} onClose={onClose} shared={shared} /> : null}</SheetContent>
    </Sheet>
  );
}

function Loader({ productId, onClose, shared }: { productId: string | null; onClose: () => void; shared: InventoryShared }) {
  const [loaded, setLoaded] = React.useState<ProductFormValues | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!productId) return;
    let cancelled = false;
    void getProductAction(shared.slug, productId).then((r) => {
      if (cancelled) return;
      if (r.ok) setLoaded(r.product); else setLoadError(r.message ?? "Could not load the product.");
    });
    return () => { cancelled = true; };
  }, [productId, shared.slug]);

  if (productId && !loaded) {
    return (
      <SheetHeader>
        <SheetTitle>Edit product</SheetTitle>
        <SheetDescription>{loadError ?? "Loading…"}</SheetDescription>
      </SheetHeader>
    );
  }
  return <ProductForm productId={productId} initial={loaded} onClose={onClose} shared={shared} />;
}

function MarginHint({ cost, sell }: { cost: string | undefined; sell: string | undefined }) {
  const c = Number(cost), s = Number(sell);
  if (!s || Number.isNaN(c) || Number.isNaN(s)) return null;
  const m = marginPct(c * 100, s * 100);
  return m === null ? null : <span className={m < 0 ? "text-danger-fg" : "text-success-fg"}>Margin {formatPct(m)}</span>;
}

function ProductForm({ productId, initial, onClose, shared }: { productId: string | null; initial: ProductFormValues | null; onClose: () => void; shared: InventoryShared }) {
  const router = useRouter();
  const isEdit = productId !== null;
  const [formError, setFormError] = React.useState<string | null>(null);
  const [imageFile, setImageFile] = React.useState<File | null>(null);
  const [preview, setPreview] = React.useState<string | null>(null);

  const { register, control, handleSubmit, setError, watch, formState: { errors, isSubmitting } } = useZodForm(productSchema, {
    defaultValues: initial
      ? { name: initial.name, description: initial.description, category: initial.category, supplierId: initial.supplierId, taxable: initial.taxable, branchId: "", variants: initial.variants }
      : { name: "", description: "", category: "", supplierId: "", taxable: true, branchId: shared.selectedBranch ?? shared.branches[0]?.id ?? "", variants: [blankVariant()] },
  });
  // keyName: our variants carry a real `id`, so React's list key must not overwrite it.
  const { fields, append, remove } = useFieldArray({ control, name: "variants", keyName: "_key" });

  React.useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const pickImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) { setFormError("That image is larger than 2 MB."); return; }
    setFormError(null);
    setImageFile(file);
    setPreview(URL.createObjectURL(file));
  };

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const result = await saveProductAction(shared.slug, productId, values);
    if (!result.ok) {
      applyFieldErrors(result.fieldErrors, (name, message) => setError(name as never, { message }));
      setFormError(result.message ?? "Could not save the product.");
      return;
    }
    if (imageFile) {
      const fd = new FormData();
      fd.set("image", imageFile);
      const up = await uploadProductImageAction(shared.slug, result.productId, fd);
      if (!up.ok) { setFormError(`Product saved, but the image was not uploaded: ${up.message ?? "unknown error"}`); router.refresh(); return; }
    }
    router.refresh();
    onClose();
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
      <SheetHeader>
        <SheetTitle>{isEdit ? "Edit product" : "Add product"}</SheetTitle>
        <SheetDescription>{isEdit ? "Changes apply everywhere straight away. Stock is changed with Adjust stock." : "Add a product with one or more variants (sizes, colours). You can record opening stock now."}</SheetDescription>
      </SheetHeader>
      <SheetBody className="space-y-5">
        <div className="flex items-center gap-4">
          <ProductThumb src={preview ?? initial?.imageUrl ?? null} name="Product image" className="h-16 w-16" />
          <div>
            <Label htmlFor="product-image" className="inline-flex cursor-pointer items-center gap-2 rounded-md border bg-white px-3 py-2 text-xs font-medium shadow-card hover:bg-surface"><ImagePlus className="h-4 w-4" aria-hidden />{imageFile || initial?.imageUrl ? "Change image" : "Add image"}</Label>
            <input id="product-image" type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={pickImage} />
            <p className="mt-1.5 text-xs text-muted-foreground">PNG, JPG or WebP, up to 2 MB.</p>
          </div>
        </div>

        <Field label="Product name" htmlFor="p-name" error={errors.name?.message}>
          <Input id="p-name" autoComplete="off" aria-invalid={!!errors.name} {...register("name")} />
        </Field>
        <Field label="Description (optional)" htmlFor="p-desc" error={errors.description?.message}>
          <Input id="p-desc" autoComplete="off" placeholder="e.g. Hand-dyed cotton" {...register("description")} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Category" htmlFor="p-cat" error={errors.category?.message} hint="Pick one or type a new name">
            <Input id="p-cat" list="category-options" autoComplete="off" {...register("category")} />
            <datalist id="category-options">{shared.categories.map((c) => <option key={c.id} value={c.name} />)}</datalist>
          </Field>
          <Controller control={control} name="supplierId" render={({ field }) => (
            <Field label="Supplier" error={errors.supplierId?.message}>
              <Select value={field.value || NONE} onValueChange={(v) => field.onChange(v === NONE ? "" : v)}>
                <SelectTrigger aria-label="Supplier"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>No supplier</SelectItem>
                  {shared.suppliers.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
          )} />
        </div>
        <Controller control={control} name="taxable" render={({ field }) => (
          <div className="flex items-center justify-between rounded-lg border px-3.5 py-3">
            <div><p className="text-[13px] font-medium">Charge tax on this product</p><p className="text-xs text-muted-foreground">Uses your business tax rate at the point of sale.</p></div>
            <Switch checked={field.value} onCheckedChange={field.onChange} aria-label="Charge tax on this product" />
          </div>
        )} />

        {!isEdit ? (
          <Controller control={control} name="branchId" render={({ field }) => (
            <Field label="Branch for opening stock" error={errors.branchId?.message} hint="Only needed if you enter opening stock below.">
              <Select value={field.value || NONE} onValueChange={(v) => field.onChange(v === NONE ? "" : v)}>
                <SelectTrigger aria-label="Branch for opening stock"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>No opening stock</SelectItem>
                  {shared.branches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </Field>
          )} />
        ) : null}

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">Variants</h3>
            <Button type="button" variant="outline" size="sm" disabled={fields.length >= 30} onClick={() => append({ ...blankVariant(), name: "" })}><Plus />Add variant</Button>
          </div>
          {typeof errors.variants?.message === "string" ? <p role="alert" className="text-xs text-danger-fg">{errors.variants.message}</p> : null}
          {fields.map((field, i) => {
            const e = errors.variants?.[i];
            return (
              <fieldset key={field._key} className="space-y-3 rounded-xl border bg-surface p-4">
                <legend className="sr-only">Variant {i + 1}</legend>
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-muted-foreground">Variant {i + 1}</p>
                  {fields.length > 1 ? <Button type="button" variant="ghost" size="sm" onClick={() => remove(i)} aria-label={`Remove variant ${i + 1}`}><Trash2 />Remove</Button> : null}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Variant name" error={e?.name?.message}><Input aria-label={`Variant ${i + 1} name`} placeholder="Default, M, Indigo…" aria-invalid={!!e?.name} {...register(`variants.${i}.name` as const)} /></Field>
                  <Field label="SKU" error={e?.sku?.message}><Input aria-label={`Variant ${i + 1} SKU`} className="font-mono text-xs" aria-invalid={!!e?.sku} {...register(`variants.${i}.sku` as const)} /></Field>
                  <Field label="Barcode (optional)" error={e?.barcode?.message}><Input aria-label={`Variant ${i + 1} barcode`} className="font-mono text-xs" inputMode="numeric" aria-invalid={!!e?.barcode} {...register(`variants.${i}.barcode` as const)} /></Field>
                  <Field label="Minimum stock" error={e?.minStock?.message} hint="Low-stock alert below this"><Input aria-label={`Variant ${i + 1} minimum stock`} inputMode="numeric" placeholder="0" {...register(`variants.${i}.minStock` as const)} /></Field>
                  <Field label="Cost price" error={e?.costPrice?.message}><Input aria-label={`Variant ${i + 1} cost price`} inputMode="decimal" placeholder="0" aria-invalid={!!e?.costPrice} {...register(`variants.${i}.costPrice` as const)} /></Field>
                  <Field label="Selling price" error={e?.sellingPrice?.message} hint={<MarginHint cost={watch(`variants.${i}.costPrice`)} sell={watch(`variants.${i}.sellingPrice`)} />}><Input aria-label={`Variant ${i + 1} selling price`} inputMode="decimal" placeholder="0" aria-invalid={!!e?.sellingPrice} {...register(`variants.${i}.sellingPrice` as const)} /></Field>
                  {!isEdit ? <Field label="Opening stock" error={e?.openingStock?.message}><Input aria-label={`Variant ${i + 1} opening stock`} inputMode="numeric" placeholder="0" {...register(`variants.${i}.openingStock` as const)} /></Field> : null}
                </div>
              </fieldset>
            );
          })}
        </div>
        {formError ? <FormMessage>{formError}</FormMessage> : null}
      </SheetBody>
      <SheetFooter>
        <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
        <Button type="submit" loading={isSubmitting}>{isEdit ? "Save changes" : "Add product"}</Button>
      </SheetFooter>
    </form>
  );
}
