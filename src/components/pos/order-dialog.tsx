"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { FormMessage } from "@/components/auth/auth-card";
import { formatMoney } from "@/lib/money";
import { refundLineAmount } from "@/lib/pos";
import { getOrderAction, refundSaleAction } from "@/app/(app)/[businessSlug]/pos/actions";
import type { OrderView } from "@/server/services/pos";
import { ReceiptView } from "./receipt-view";
import { ReceiptActions } from "./sale-complete-dialog";

export function OrderButton({ slug, orderId, receipt }: { slug: string; orderId: string; receipt: string }) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)} aria-label={`Open sale ${receipt}`}>View</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">{open ? <OrderBody slug={slug} orderId={orderId} receipt={receipt} onClose={() => setOpen(false)} /> : null}</DialogContent>
      </Dialog>
    </>
  );
}

function OrderBody({ slug, orderId, receipt, onClose }: { slug: string; orderId: string; receipt: string; onClose: () => void }) {
  const router = useRouter();
  const [view, setView] = React.useState<OrderView | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [refunding, setRefunding] = React.useState(false);
  const [qty, setQty] = React.useState<Record<string, string>>({});
  const [restock, setRestock] = React.useState(true);
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [done, setDone] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    const r = await getOrderAction(slug, orderId);
    if (r.ok) setView(r.view); else setError(r.message ?? "Could not load the sale.");
  }, [slug, orderId]);
  React.useEffect(() => { void load(); }, [load]);

  if (!view) {
    return (
      <DialogHeader>
        <DialogTitle>Sale {receipt}</DialogTitle>
        <DialogDescription>{error ?? "Loading…"}</DialogDescription>
      </DialogHeader>
    );
  }

  const money = (m: number) => formatMoney(m, { currency: view.receipt.currency });
  const chosen = view.items.map((i) => ({ item: i, q: Math.max(0, Math.min(i.quantity - i.refunded, Math.floor(Number(qty[i.id] ?? 0)) || 0)) }));
  const estimate = chosen.reduce((s, c) => s + refundLineAmount(c.item.lineTotal, c.item.quantity, c.item.refunded, c.q), 0);
  const anyChosen = chosen.some((c) => c.q > 0);

  const submit = async () => {
    setBusy(true);
    setError(null);
    const r = await refundSaleAction(slug, { orderId, reason, items: chosen.filter((c) => c.q > 0).map((c) => ({ orderItemId: c.item.id, quantity: c.q, restock })) });
    setBusy(false);
    if (!r.ok) { setError(r.message ?? "The refund could not be recorded."); return; }
    setDone(`Refund ${r.reference} recorded for ${money(r.amount)}. Hand the money back to the customer yourself: no payment provider is connected, so nothing is returned automatically.`);
    setRefunding(false);
    setQty({});
    await load();
    router.refresh();
  };

  return (
    <div className="space-y-4">
      <DialogHeader>
        <DialogTitle>Sale {view.receipt.receiptNumber}</DialogTitle>
        <DialogDescription>{view.receipt.customer ?? "Walk-in customer"} · {view.receipt.branchName}</DialogDescription>
      </DialogHeader>
      {done ? <FormMessage tone="success">{done}</FormMessage> : null}
      <ReceiptView r={view.receipt} />
      {view.refunds.length > 0 ? (
        <ul className="space-y-1 rounded-lg border bg-surface p-3 text-xs">
          {view.refunds.map((r) => <li key={r.reference} className="flex justify-between gap-3"><span>{r.reference}{r.reason ? ` · ${r.reason}` : ""}</span><span className="tabular font-medium">-{money(r.amount)}</span></li>)}
        </ul>
      ) : null}
      <ReceiptActions receipt={view.receipt} slug={slug} defaultEmail={view.customerEmail} />

      {view.canRefund ? (
        refunding ? (
          <div className="space-y-3 rounded-xl border p-4">
            <h3 className="text-sm font-semibold">Refund items</h3>
            <ul className="space-y-2">
              {view.items.map((i) => {
                const left = i.quantity - i.refunded;
                return (
                  <li key={i.id} className="grid grid-cols-[1fr_72px] items-center gap-3 text-[13px]">
                    <div className="min-w-0"><p className="truncate font-medium">{i.name}</p><p className="text-xs text-muted-foreground">Sold {i.quantity}{i.refunded ? `, ${i.refunded} already refunded` : ""}</p></div>
                    {left > 0 ? <Input inputMode="numeric" aria-label={`Quantity of ${i.name} to refund (up to ${left})`} placeholder={`0–${left}`} value={qty[i.id] ?? ""} onChange={(e) => setQty({ ...qty, [i.id]: e.target.value.replace(/\D/g, "") })} className="h-8 text-right" /> : <span className="text-right text-xs text-muted-foreground">Done</span>}
                  </li>
                );
              })}
            </ul>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={restock} onChange={(e) => setRestock(e.target.checked)} className="h-4 w-4 accent-[var(--brand-600)]" />Return the items to stock</label>
            <Input aria-label="Reason for the refund" placeholder="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} />
            {error ? <FormMessage>{error}</FormMessage> : null}
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Refund {money(estimate)}</span>
              <div className="flex gap-2"><Button variant="ghost" onClick={() => setRefunding(false)} disabled={busy}>Cancel</Button><Button variant="danger" onClick={submit} loading={busy} disabled={!anyChosen}>Record refund</Button></div>
            </div>
          </div>
        ) : <Button variant="outline" onClick={() => { setDone(null); setRefunding(true); }}>Refund items</Button>
      ) : null}
      <DialogFooter><Button onClick={onClose}>Close</Button></DialogFooter>
    </div>
  );
}
