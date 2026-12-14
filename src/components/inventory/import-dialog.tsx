"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormMessage } from "@/components/auth/auth-card";
import { importCatalogAction } from "@/app/(app)/[businessSlug]/(workspace)/inventory/actions";
import type { ImportSummary } from "@/server/services/inventory";
import type { InventoryShared } from "./inventory-provider";

export function ImportDialog({ open, onClose, shared }: { open: boolean; onClose: () => void; shared: InventoryShared }) {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-xl">{open ? <ImportForm onClose={onClose} shared={shared} /> : null}</DialogContent>
    </Dialog>
  );
}

function ImportForm({ onClose, shared }: { onClose: () => void; shared: InventoryShared }) {
  const router = useRouter();
  const [csv, setCsv] = React.useState("");
  const [fileName, setFileName] = React.useState("");
  const [branchId, setBranchId] = React.useState(shared.selectedBranch ?? shared.branches[0]?.id ?? "");
  const [summary, setSummary] = React.useState<ImportSummary | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [finished, setFinished] = React.useState(false);

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setSummary(null);
    setError(null);
    if (!file) return;
    if (file.size > 1_000_000) { setError("That file is larger than 1 MB."); return; }
    setFileName(file.name);
    setCsv(await file.text());
  };

  const run = async (dryRun: boolean) => {
    setBusy(true);
    setError(null);
    const result = await importCatalogAction(shared.slug, { csv, branchId, dryRun });
    setBusy(false);
    if (!result.ok) { setError(result.message ?? "The import failed."); return; }
    setSummary(result);
    if (!dryRun) { setFinished(true); router.refresh(); }
  };

  return (
    <div className="space-y-4">
      <DialogHeader>
        <DialogTitle>{finished ? "Import complete" : "Import products from CSV"}</DialogTitle>
        <DialogDescription>
          {finished ? "The new products are in your catalogue." : "Needs a header row with name, sku and price. Optional columns: barcode, category, description, cost, min_stock, stock. Rows whose SKU already exists are skipped."}
        </DialogDescription>
      </DialogHeader>

      {!finished ? (
        <>
          <Field label="CSV file" htmlFor="imp-file" hint={fileName || "Up to 500 products and 1 MB."}>
            <Input id="imp-file" type="file" accept=".csv,text/csv" onChange={onFile} className="h-auto py-2" />
          </Field>
          <Field label="Branch for opening stock" hint="Used when the file has a stock column.">
            <Select value={branchId} onValueChange={setBranchId}>
              <SelectTrigger aria-label="Branch for opening stock"><SelectValue placeholder="Choose a branch" /></SelectTrigger>
              <SelectContent>{shared.branches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
        </>
      ) : null}

      {error ? <FormMessage>{error}</FormMessage> : null}
      {summary ? (
        <div className="space-y-2">
          <FormMessage tone="success">{finished ? `${summary.created} product${summary.created === 1 ? "" : "s"} imported.` : `${summary.creatable} product${summary.creatable === 1 ? "" : "s"} ready to import.`}</FormMessage>
          {summary.issues.length > 0 ? (
            <div className="max-h-36 overflow-y-auto rounded-lg border bg-surface p-3 text-xs">
              <p className="mb-1 font-semibold">{summary.issues.length} row{summary.issues.length === 1 ? "" : "s"} skipped</p>
              <ul className="space-y-0.5 text-muted-foreground">{summary.issues.map((i, n) => <li key={n}>{i.row ? `Row ${i.row}: ` : ""}{i.message}</li>)}</ul>
            </div>
          ) : null}
        </div>
      ) : null}

      <DialogFooter>
        {finished ? <Button onClick={onClose}>Done</Button> : (
          <>
            <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
            {summary && summary.creatable > 0 ? (
              <Button onClick={() => run(false)} loading={busy}>Import {summary.creatable} product{summary.creatable === 1 ? "" : "s"}</Button>
            ) : (
              <Button onClick={() => run(true)} disabled={!csv} loading={busy}>Check file</Button>
            )}
          </>
        )}
      </DialogFooter>
    </div>
  );
}
