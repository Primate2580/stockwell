import { Repeat2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow, TableShell } from "@/components/ui/table";
import { formatPct } from "@/lib/format";
import { PAGE_SIZE, type InventoryQuery } from "@/lib/inventory";
import { formatMoney } from "@/lib/money";
import type { StockMovementType } from "@/generated/prisma/enums";
import type { CatalogRow, MovementView, TransferView } from "@/server/services/inventory";
import { PagedFooter } from "./inventory-filters";
import { ProductThumb } from "./product-thumb";
import { RowActions } from "./row-actions";

const stateBadge = {
  in: { label: "In stock", tone: "success" },
  low: { label: "Low stock", tone: "warning" },
  out: { label: "Out of stock", tone: "danger" },
} as const;
const qtyTone = { in: "text-foreground", low: "text-warning-fg", out: "text-danger-fg" } as const;

export function CatalogTable({ rows, total, query, currency, perms }: { rows: CatalogRow[]; total: number; query: InventoryQuery; currency: string; perms: { manage: boolean; adjust: boolean } }) {
  const money = (m: number) => formatMoney(m, { currency });
  const filtered = !!(query.q || query.category || query.stock !== "all");
  return (
    <TableShell>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="px-6">Product &amp; Variants</TableHead><TableHead>SKU / Barcode</TableHead><TableHead>Category &amp; Supplier</TableHead>
            <TableHead className="text-right">Cost / Sell</TableHead><TableHead className="text-right">Margin</TableHead><TableHead className="text-right">Stock / Min</TableHead>
            <TableHead>Status</TableHead><TableHead className="w-12"><span className="sr-only">Actions</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow><TableCell colSpan={8}><EmptyState title={filtered ? "No products match these filters" : "No products yet"} description={filtered ? "Try a different search or clear the filters." : "Add your first product or import a CSV to get started."} className="py-14" /></TableCell></TableRow>
          ) : rows.map((r) => {
            const badge = stateBadge[r.state];
            return (
              <TableRow key={r.id}>
                <TableCell className="px-6">
                  <div className="flex items-center gap-3.5">
                    <ProductThumb src={r.imageUrl} name={r.name} />
                    <div className="min-w-0">
                      <p className="truncate font-display text-[15px] font-semibold leading-tight">{r.name}</p>
                      {r.detail ? <p className="mt-0.5 max-w-[280px] truncate text-xs text-muted-foreground">{r.detail}</p> : null}
                    </div>
                  </div>
                </TableCell>
                <TableCell><p className="font-mono text-xs">{r.sku}</p>{r.barcode ? <p className="font-mono text-xs text-muted-foreground">{r.barcode}</p> : null}</TableCell>
                <TableCell><p className="text-[13px] font-medium">{r.category ?? "Uncategorised"}</p><p className="text-xs text-muted-foreground">{r.supplier ?? "No supplier"}</p></TableCell>
                <TableCell className="whitespace-nowrap text-right"><p className="tabular font-semibold">{money(r.sell)}</p><p className="tabular text-xs text-muted-foreground">Cost: {money(r.cost)}</p></TableCell>
                <TableCell className="text-right text-xs font-semibold">{r.margin === null ? "—" : <span className={r.margin < 0 ? "text-danger-fg" : "text-success-fg"}>{formatPct(r.margin)}</span>}</TableCell>
                <TableCell className="text-right"><p className={`tabular font-display text-[15px] font-semibold ${qtyTone[r.state]}`}>{r.qty.toLocaleString("en")}</p><p className="text-xs text-muted-foreground">Min: {r.min}</p></TableCell>
                <TableCell><Badge tone={badge.tone}>{badge.label}</Badge></TableCell>
                <TableCell><RowActions row={r} perms={perms} /></TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <TableFooter><PagedFooter page={query.page} pageSize={PAGE_SIZE} total={total} noun="products" /></TableFooter>
    </TableShell>
  );
}

const typeLabel: Record<StockMovementType, string> = {
  OPENING: "Opening stock", PURCHASE: "Stock received", SALE: "Sale", RETURN: "Return", ADJUSTMENT: "Adjustment", DAMAGE: "Damaged", TRANSFER_IN: "Transfer in", TRANSFER_OUT: "Transfer out",
};

const when = (iso: string, tz: string) => new Intl.DateTimeFormat("en", { timeZone: tz, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));

export function HistoryTable({ rows, total, query, timeZone }: { rows: MovementView[]; total: number; query: InventoryQuery; timeZone: string }) {
  return (
    <TableShell>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="px-6">When</TableHead><TableHead>Product</TableHead><TableHead>Branch</TableHead><TableHead>Type</TableHead>
            <TableHead className="text-right">Change</TableHead><TableHead className="text-right">Balance</TableHead><TableHead>Reason</TableHead><TableHead className="px-6">By</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow><TableCell colSpan={8}><EmptyState title="No stock movements found" description="Stock changes from sales, receipts, adjustments and transfers appear here." className="py-14" /></TableCell></TableRow>
          ) : rows.map((m) => (
            <TableRow key={m.id}>
              <TableCell className="whitespace-nowrap px-6 text-xs text-muted-foreground">{when(m.at, timeZone)}</TableCell>
              <TableCell><p className="max-w-[240px] truncate text-[13px] font-medium">{m.product}</p><p className="font-mono text-xs text-muted-foreground">{m.sku}</p></TableCell>
              <TableCell className="text-muted-foreground">{m.branch}</TableCell>
              <TableCell><Badge tone={m.delta > 0 ? "success" : "neutral"}>{typeLabel[m.type]}</Badge></TableCell>
              <TableCell className={`tabular text-right font-semibold ${m.delta > 0 ? "text-success-fg" : "text-danger-fg"}`}>{m.delta > 0 ? "+" : "\u2212"}{Math.abs(m.delta).toLocaleString("en")}</TableCell>
              <TableCell className="tabular text-right">{m.after.toLocaleString("en")}</TableCell>
              <TableCell className="max-w-[220px] truncate text-xs text-muted-foreground">{m.reason ?? "—"}</TableCell>
              <TableCell className="whitespace-nowrap px-6 text-xs text-muted-foreground">{m.by ?? "System"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <TableFooter><PagedFooter page={query.page} pageSize={PAGE_SIZE} total={total} noun="movements" /></TableFooter>
    </TableShell>
  );
}

export function TransfersTable({ rows, total, query, timeZone }: { rows: TransferView[]; total: number; query: InventoryQuery; timeZone: string }) {
  return (
    <TableShell>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="px-6">Reference</TableHead><TableHead>From</TableHead><TableHead>To</TableHead><TableHead className="text-right">Products</TableHead>
            <TableHead className="text-right">Units</TableHead><TableHead>Status</TableHead><TableHead>Date</TableHead><TableHead className="px-6">By</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow><TableCell colSpan={8}><EmptyState icon={<Repeat2 />} title="No transfers yet" description="Use Transfer stock to move products between branches." className="py-14" /></TableCell></TableRow>
          ) : rows.map((t) => (
            <TableRow key={t.id}>
              <TableCell className="px-6 font-mono text-xs">{t.reference}</TableCell>
              <TableCell>{t.from}</TableCell><TableCell>{t.to}</TableCell>
              <TableCell className="tabular text-right">{t.items}</TableCell><TableCell className="tabular text-right">{t.units.toLocaleString("en")}</TableCell>
              <TableCell><Badge tone={t.status === "COMPLETED" ? "success" : t.status === "CANCELLED" ? "danger" : "warning"}>{t.status === "IN_TRANSIT" ? "In transit" : t.status.charAt(0) + t.status.slice(1).toLowerCase()}</Badge></TableCell>
              <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{when(t.at, timeZone)}</TableCell>
              <TableCell className="whitespace-nowrap px-6 text-xs text-muted-foreground">{t.by ?? "System"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <TableFooter><PagedFooter page={query.page} pageSize={PAGE_SIZE} total={total} noun="transfers" /></TableFooter>
    </TableShell>
  );
}
