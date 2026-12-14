import { Receipt } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow, TableShell } from "@/components/ui/table";
import { PagedFooter } from "@/components/inventory/inventory-filters";
import { PAGE_SIZE } from "@/lib/inventory";
import { formatMoney } from "@/lib/money";
import type { HistoryRow } from "@/server/services/pos";
import type { HistoryQuery } from "@/server/validation/pos";
import { OrderButton } from "./order-dialog";

const statusBadge = {
  COMPLETED: { label: "Completed", tone: "success" }, PARTIALLY_REFUNDED: { label: "Partly refunded", tone: "warning" },
  REFUNDED: { label: "Refunded", tone: "neutral" }, PENDING: { label: "Pending", tone: "warning" }, CANCELLED: { label: "Cancelled", tone: "danger" },
} as const;

export function HistoryTable({ rows, total, query, currency, timeZone, slug }: { rows: HistoryRow[]; total: number; query: HistoryQuery; currency: string; timeZone: string; slug: string }) {
  const when = (iso: string) => new Intl.DateTimeFormat("en", { timeZone, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
  return (
    <TableShell>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="px-6">Receipt</TableHead><TableHead>Date</TableHead><TableHead>Customer</TableHead><TableHead>Branch</TableHead>
            <TableHead className="text-right">Items</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Total</TableHead><TableHead className="w-24 px-6"><span className="sr-only">Open</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow><TableCell colSpan={8}><EmptyState icon={<Receipt />} title="No sales found" description="Completed sales appear here with their receipts and refunds." className="py-14" /></TableCell></TableRow>
          ) : rows.map((r) => {
            const b = statusBadge[r.status];
            return (
              <TableRow key={r.id}>
                <TableCell className="px-6 font-mono text-xs">{r.receiptNumber}</TableCell>
                <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{when(r.at)}</TableCell>
                <TableCell className="font-medium">{r.customer}</TableCell>
                <TableCell className="text-muted-foreground">{r.branch}</TableCell>
                <TableCell className="tabular text-right">{r.items}</TableCell>
                <TableCell><Badge tone={b.tone}>{b.label}</Badge></TableCell>
                <TableCell className="tabular whitespace-nowrap text-right font-medium">{formatMoney(r.total, { currency })}</TableCell>
                <TableCell className="px-6 text-right"><OrderButton slug={slug} orderId={r.id} receipt={r.receiptNumber} /></TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <TableFooter><PagedFooter page={query.page} pageSize={PAGE_SIZE} total={total} noun="sales" /></TableFooter>
    </TableShell>
  );
}
