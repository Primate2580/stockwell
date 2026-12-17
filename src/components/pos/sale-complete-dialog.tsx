"use client";
import * as React from "react";
import { CheckCircle2, Mail, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { FormMessage } from "@/components/auth/auth-card";
import { formatMoney } from "@/lib/money";
import { emailReceiptAction } from "@/app/(app)/[businessSlug]/pos/actions";
import type { ReceiptData } from "@/server/services/pos";
import { ReceiptView } from "./receipt-view";

/** Shows the receipt with Print and Email buttons. Used after a sale and from the history screen. */
export function ReceiptActions({ receipt, slug, defaultEmail }: { receipt: ReceiptData; slug: string; defaultEmail?: string | null }) {
  const [email, setEmail] = React.useState(defaultEmail ?? "");
  const [state, setState] = React.useState<{ tone: "success" | "danger"; text: string } | null>(null);
  const [busy, setBusy] = React.useState(false);

  const send = async () => {
    setBusy(true);
    setState(null);
    const r = await emailReceiptAction(slug, { orderId: receipt.orderId, to: email });
    setBusy(false);
    setState(r.ok ? { tone: "success", text: r.simulated ? "Email is switched off on this server, so the receipt was not sent." : "Receipt emailed." } : { tone: "danger", text: r.message ?? "Could not send the receipt." });
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={() => window.print()}><Printer />Print receipt</Button>
        <Input type="email" placeholder="customer@email.com" aria-label="Email address for the receipt" value={email} onChange={(e) => setEmail(e.target.value)} className="h-9" />
        <Button type="button" variant="outline" onClick={send} loading={busy} disabled={!email.trim()}><Mail />Email</Button>
      </div>
      {state ? <FormMessage tone={state.tone}>{state.text}</FormMessage> : null}
    </div>
  );
}

export function SaleCompleteDialog({ receipt, slug, onNewSale }: { receipt: ReceiptData | null; slug: string; onNewSale: () => void }) {
  return (
    <Dialog open={receipt !== null} onOpenChange={(o) => { if (!o) onNewSale(); }}>
      <DialogContent className="max-w-md">
        {receipt ? (
          <>
            <DialogHeader>
              <div className="mb-1 flex items-center gap-2 text-success-fg"><CheckCircle2 className="h-5 w-5" aria-hidden /><span className="text-sm font-semibold">Sale complete</span></div>
              <DialogTitle>{formatMoney(receipt.total, { currency: receipt.currency })} paid</DialogTitle>
              <DialogDescription>
                Receipt {receipt.receiptNumber}.{receipt.change > 0 ? ` Give ${formatMoney(receipt.change, { currency: receipt.currency })} change.` : ""}
              </DialogDescription>
            </DialogHeader>
            {receipt.simulated ? <p className="rounded-lg bg-banner-bg px-3 py-2 text-xs text-banner-fg">Simulated payment: the sale and stock are recorded, but no real money moved.</p> : null}
            <ReceiptView r={receipt} />
            <ReceiptActions receipt={receipt} slug={slug} />
            <DialogFooter><Button size="lg" onClick={onNewSale}>New sale</Button></DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
