"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { useFieldArray } from "react-hook-form";
import { ArrowLeft, Check, FileUp, Plus } from "lucide-react";
import { currencySymbol } from "@/config/locale";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useZodForm } from "@/lib/use-zod-form";
import { parseProductCsv } from "@/lib/csv";
import { applyFieldErrors } from "@/lib/form-errors";
import { cn } from "@/lib/utils";
import { useOnboardingReady, useOnboardingStore } from "@/stores/onboarding-store";
import { inventoryStepSchema, type StarterProductInput } from "@/server/validation/onboarding";
import { completeOnboardingAction } from "@/app/onboarding/actions";
import { FormMessage } from "@/components/auth/auth-card";
import { PaperStep } from "./paper-step";
import { StepCard, StepFooter, StepSkeleton } from "./step-card";

const MAX_ROWS = 50;
const blankRow = (): StarterProductInput => ({ name: "", sku: "", price: "", stock: "" });
const cell = "h-8 rounded-md border-transparent bg-transparent px-2 text-[13px] shadow-none hover:border-input focus-visible:bg-white";

export function InventoryStep({ userId }: { userId: string }) {
  const ready = useOnboardingReady(userId);
  const complete = useOnboardingStore((s) => s.profile !== null && s.branch !== null);
  const router = useRouter();
  const press = useOnboardingStore((s) => s.profile?.businessType === "PRINTING_PRESS");
  React.useEffect(() => { if (ready && !complete) router.replace("/onboarding/business"); }, [ready, complete, router]);
  if (!ready || !complete) return <StepSkeleton />;
  return press ? <PaperStep /> : <InventoryForm />;
}

function InventoryForm() {
  const router = useRouter();
  const fileRef = React.useRef<HTMLInputElement>(null);
  const profile = useOnboardingStore((s) => s.profile)!;
  const saved = useOnboardingStore((s) => s.products);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [importNote, setImportNote] = React.useState<{ tone: "danger" | "success"; text: string } | null>(null);
  const [finishing, setFinishing] = React.useState(false);
  const symbol = currencySymbol(profile.currency);

  const { register, control, handleSubmit, getValues, setError, formState: { errors, isSubmitting } } = useZodForm(inventoryStepSchema, {
    defaultValues: { products: saved && saved.length > 0 ? saved : [blankRow(), blankRow(), blankRow()] },
  });
  const { fields, append, replace } = useFieldArray({ control, name: "products" });

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 1_000_000) return setImportNote({ tone: "danger", text: "That file is too large. Keep it under 1 MB." });
    const { rows, error } = parseProductCsv(await file.text());
    if (error) return setImportNote({ tone: "danger", text: error });
    if (rows.length === 0) return setImportNote({ tone: "danger", text: "No products found in that file." });
    replace(rows.slice(0, MAX_ROWS));
    setImportNote({ tone: "success", text: rows.length > MAX_ROWS ? `Loaded the first ${MAX_ROWS} of ${rows.length} products.` : `Loaded ${rows.length} product${rows.length === 1 ? "" : "s"} from ${file.name}. Review them below.` });
  };

  const back = () => {
    useOnboardingStore.getState().setProducts(getValues("products"));
    router.push("/onboarding/branch");
  };

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const { profile: p, branch, invites } = useOnboardingStore.getState();
    if (!p || !branch) return router.replace("/onboarding/business");
    useOnboardingStore.getState().setProducts(values.products);

    const result = await completeOnboardingAction({ profile: p, branch, invites: invites ?? [], products: values.products });
    if (result.ok) {
      setFinishing(true);
      useOnboardingStore.getState().clear();
      window.location.replace(`/${result.slug}/get-started`); // full load: a client redirect would lose the race with the wizard guard
      return;
    }
    const productErrors = Object.fromEntries(Object.entries(result.fieldErrors ?? {}).filter(([k]) => k.startsWith("products.")));
    applyFieldErrors(productErrors, (name, message) => setError(name as never, { message }));
    const otherKeys = Object.keys(result.fieldErrors ?? {}).filter((k) => !k.startsWith("products."));
    setFormError(otherKeys.length > 0 ? `${result.message ?? "Some details need fixing."} (${otherKeys.join(", ")})` : (result.message ?? "Something went wrong. Please try again."));
  });

  return (
    <StepCard title="Add your initial inventory" description="Import a product spreadsheet or enter a few starter items to begin selling right away.">
      <form onSubmit={onSubmit} noValidate>
        <div className="flex items-center justify-between rounded-xl border border-dashed border-slate-400 bg-surface px-5 py-4">
          <div className="flex min-w-0 flex-1 items-center gap-3.5">
            <span className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[10px] bg-mint text-mint-fg"><FileUp className="h-[18px] w-[18px]" aria-hidden /></span>
            <div className="min-w-0">
              <p className="text-sm font-semibold">Bulk import via CSV</p>
              <p className="text-xs text-muted-foreground">Columns: name, sku, price, stock.</p>
            </div>
          </div>
          <input ref={fileRef} type="file" accept=".csv,text/csv" className="sr-only" tabIndex={-1} onChange={onFile} aria-label="Choose a CSV file" />
          <Button type="button" variant="outline" size="md" className="ml-4 shrink-0" onClick={() => fileRef.current?.click()}>Upload CSV</Button>
        </div>
        {importNote ? <div className="mt-3"><FormMessage tone={importNote.tone}>{importNote.text}</FormMessage></div> : null}

        <div className="mt-6 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Quick-add starter products</h2>
          <span className="text-xs text-muted-foreground">Prices in {profile.currency} ({symbol})</span>
        </div>
        <div className="mt-3 overflow-hidden rounded-lg border">
          <table className="w-full text-[13px]">
            <thead className="bg-surface text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-3 text-left font-normal">Product name</th>
                <th scope="col" className="w-[150px] px-3 py-3 text-left font-normal">SKU</th>
                <th scope="col" className="w-[120px] px-3 py-3 text-right font-normal">Unit price ({symbol})</th>
                <th scope="col" className="w-[84px] px-3 py-3 text-right font-normal">Stock</th>
              </tr>
            </thead>
            <tbody>
              {fields.map((field, i) => {
                const e = errors.products?.[i];
                return (
                  <tr key={field.id} className="border-t align-top">
                    <td className="px-1.5 py-1.5">
                      <Input aria-label={`Product ${i + 1} name`} placeholder="e.g. Linen Shirt — Indigo" aria-invalid={!!e?.name} title={e?.name?.message} className={cn(cell, e?.name && "border-danger-fg")} {...register(`products.${i}.name` as const)} />
                      {e?.name?.message ? <p role="alert" className="px-2 text-[11px] text-danger-fg">{e.name.message}</p> : null}
                    </td>
                    <td className="px-1.5 py-1.5">
                      <Input aria-label={`Product ${i + 1} SKU`} placeholder="SKU-001" aria-invalid={!!e?.sku} title={e?.sku?.message} className={cn(cell, "font-mono text-xs", e?.sku && "border-danger-fg")} {...register(`products.${i}.sku` as const)} />
                      {e?.sku?.message ? <p role="alert" className="px-2 text-[11px] text-danger-fg">{e.sku.message}</p> : null}
                    </td>
                    <td className="px-1.5 py-1.5">
                      <Input aria-label={`Product ${i + 1} price`} inputMode="decimal" placeholder="0" aria-invalid={!!e?.price} title={e?.price?.message} className={cn(cell, "text-right", e?.price && "border-danger-fg")} {...register(`products.${i}.price` as const)} />
                      {e?.price?.message ? <p role="alert" className="px-2 text-right text-[11px] text-danger-fg">{e.price.message}</p> : null}
                    </td>
                    <td className="px-1.5 py-1.5">
                      <Input aria-label={`Product ${i + 1} stock`} inputMode="numeric" placeholder="0" aria-invalid={!!e?.stock} title={e?.stock?.message} className={cn(cell, "text-right", e?.stock && "border-danger-fg")} {...register(`products.${i}.stock` as const)} />
                      {e?.stock?.message ? <p role="alert" className="px-2 text-right text-[11px] text-danger-fg">{e.stock.message}</p> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-2 flex items-center justify-between">
          <Button type="button" variant="ghost" size="sm" disabled={fields.length >= MAX_ROWS} onClick={() => append(blankRow())}><Plus aria-hidden />Add row</Button>
          <span className="text-xs text-muted-foreground">Blank rows are ignored. Cost prices can be added later in Inventory.</span>
        </div>
        {typeof errors.products?.message === "string" ? <p role="alert" className="mt-2 text-xs text-danger-fg">{errors.products.message}</p> : null}
        {formError ? <div className="mt-3"><FormMessage>{formError}</FormMessage></div> : null}

        <StepFooter>
          <Button type="button" variant="ghost" size="lg" onClick={back} disabled={isSubmitting || finishing}><ArrowLeft aria-hidden />Back</Button>
          <Button type="submit" size="lg" loading={isSubmitting || finishing}>Finish setup<Check aria-hidden /></Button>
        </StepFooter>
      </form>
    </StepCard>
  );
}
