import { formatMoney } from "@/lib/money";
import type { ReceiptData } from "@/server/services/pos";

const PRINT_CSS = `
@media print {
  body * { visibility: hidden !important; }
  #receipt-print, #receipt-print * { visibility: visible !important; }
  #receipt-print { position: fixed; left: 0; top: 0; width: 80mm; margin: 0; padding: 4mm; border: 0; box-shadow: none; background: #fff; color: #000; }
}
@page { margin: 0; }`;

/** The customer's receipt. The same markup is shown on screen and printed (80 mm roll width). */
export function ReceiptView({ r }: { r: ReceiptData }) {
  const m = (v: number) => formatMoney(v, { currency: r.currency });
  const when = new Intl.DateTimeFormat("en", { timeZone: r.timeZone, dateStyle: "medium", timeStyle: "short" }).format(new Date(r.at));
  return (
    <>
      <style>{PRINT_CSS}</style>
      <div id="receipt-print" className="mx-auto w-full max-w-[320px] rounded-lg border bg-white p-4 font-mono text-[12px] leading-5 text-foreground">
        <div className="text-center">
          <p className="text-sm font-bold">{r.businessName}</p>
          <p>{r.branchName}{r.branchCity ? `, ${r.branchCity}` : ""}</p>
        </div>
        <div className="my-2 border-t border-dashed" />
        <p>Receipt {r.receiptNumber}</p>
        <p>{when}</p>
        <p>Cashier: {r.cashier}</p>
        {r.customer ? <p>Customer: {r.customer}</p> : null}
        {r.status !== "COMPLETED" ? <p className="font-bold uppercase">{r.status.replace("_", " ")}</p> : null}
        <div className="my-2 border-t border-dashed" />
        <ul className="space-y-1">
          {r.lines.map((l, i) => (
            <li key={`${l.sku}-${i}`}>
              <div className="flex justify-between gap-3"><span className="min-w-0 break-words">{l.name}</span><span className="shrink-0">{m(l.lineTotal)}</span></div>
              <div className="text-muted-foreground">{l.quantity} x {m(l.unitPrice)}</div>
            </li>
          ))}
        </ul>
        <div className="my-2 border-t border-dashed" />
        <dl className="space-y-0.5">
          <div className="flex justify-between"><dt>Subtotal</dt><dd>{m(r.subtotal)}</dd></div>
          {r.discount > 0 ? <div className="flex justify-between"><dt>Discount</dt><dd>-{m(r.discount)}</dd></div> : null}
          <div className="flex justify-between"><dt>{r.taxName} ({r.taxRate}%)</dt><dd>{m(r.tax)}</dd></div>
          <div className="flex justify-between text-sm font-bold"><dt>Total</dt><dd>{m(r.total)}</dd></div>
        </dl>
        <div className="my-2 border-t border-dashed" />
        <ul className="space-y-0.5">
          {r.payments.map((p, i) => (
            <li key={i} className="flex justify-between gap-3"><span>{p.method}{p.detail ? ` ${p.detail}` : ""}{p.status !== "SETTLED" ? ` (${p.status.toLowerCase()})` : ""}</span><span>{m(p.amount)}</span></li>
          ))}
          {r.change > 0 ? <li className="flex justify-between"><span>Cash received</span><span>{m(r.received)}</span></li> : null}
          {r.change > 0 ? <li className="flex justify-between"><span>Change</span><span>{m(r.change)}</span></li> : null}
        </ul>
        {r.simulated ? <p className="mt-2 border border-dashed p-1 text-center text-[11px] uppercase">Simulated payment. No money moved.</p> : null}
        {r.footer ? <p className="mt-3 text-center">{r.footer}</p> : null}
      </div>
    </>
  );
}
