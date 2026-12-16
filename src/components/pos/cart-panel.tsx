"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Banknote, CheckCircle2, CreditCard, Divide, Landmark, Minus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatMoney, fromMinor, toMinor, type Minor } from "@/lib/money";
import { addToCart, cartTotals, setQuantity, splitRemaining, suggestCash, type DiscountState, type PosProduct } from "@/lib/pos";
import { cn } from "@/lib/utils";
import { usePosStore, type DiscountUi, type PayMethod } from "@/stores/pos-store";
import type { PosTerminalData } from "@/server/services/pos";
import { FormMessage } from "@/components/auth/auth-card";
import { chargeSaleAction } from "@/app/(app)/[businessSlug]/pos/actions";
import { CustomerIcon, CustomerPicker } from "./customer-picker";

const methods: { value: PayMethod; label: string; icon: typeof Banknote }[] = [
  { value: "CASH", label: "Cash", icon: Banknote },
  { value: "TRANSFER", label: "Transfer", icon: Landmark },
  { value: "CARD", label: "Card", icon: CreditCard },
  { value: "SPLIT", label: "Split", icon: Divide },
];
const CARD_BRANDS = ["Visa", "Mastercard", "Verve", "Other"];

/** Turns what the cashier typed into numbers; null means the value is not usable yet. */
export function discountFromUi(d: DiscountUi): DiscountState | null {
  if (d.type === "NONE") return { type: "NONE" };
  const n = Number(d.value);
  if (!d.value.trim() || !Number.isFinite(n) || n <= 0) return null;
  if (d.type === "PERCENT") return n <= 100 ? { type: "PERCENT", value: n } : null;
  return /^\d{1,12}(\.\d{1,2})?$/.test(d.value.trim()) ? { type: "FIXED", value: toMinor(d.value.trim()) } : null;
}

const chip = (active: boolean) => cn("h-7 rounded-md border px-3 text-xs font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring", active ? "border-brand bg-brand text-white" : "border-input bg-white hover:bg-surface");

export function CartPanel({ data, slug, online, productsById, onNotice }: { data: PosTerminalData; slug: string; online: boolean; productsById: ReadonlyMap<string, PosProduct>; onNotice: (n: string) => void }) {
  const router = useRouter();
  const s = usePosStore();
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [customDiscount, setCustomDiscount] = React.useState(false);
  const money = (m: Minor) => formatMoney(m, { currency: data.currency });

  const discountState = discountFromUi(s.discount);
  const totals = React.useMemo(() => cartTotals(s.lines, productsById, discountState ?? { type: "NONE" }, data.tax), [s.lines, productsById, discountState, data.tax]);
  const cashierCapExceeded = data.maxCashierDiscountPct !== null && totals.discountAmount > Math.round((totals.subtotal * data.maxCashierDiscountPct) / 100) + 1;

  // Cash
  const tenderedMinor = s.tendered.trim() ? (/^\d{1,12}(\.\d{1,2})?$/.test(s.tendered.trim()) ? toMinor(s.tendered.trim()) : null) : totals.total;
  const change = tenderedMinor !== null ? tenderedMinor - totals.total : 0;
  // Split
  const splitRows = s.split.map((r) => ({ ...r, minor: /^\d{1,12}(\.\d{1,2})?$/.test(r.amount.trim()) ? toMinor(r.amount.trim()) : 0 }));
  const remaining = splitRemaining(totals.total, splitRows.map((r) => ({ method: r.method, amount: r.minor })));

  const empty = s.lines.length === 0;
  const blockReason =
    empty ? "Add an item to start a sale." :
    !online ? "You are offline. Reconnect to take payment." :
    discountState === null ? "Enter a valid discount." :
    cashierCapExceeded ? `Cashiers can give up to ${data.maxCashierDiscountPct}% discount.` :
    s.method === "CASH" && (tenderedMinor === null || tenderedMinor < totals.total) ? "Cash received is less than the total." :
    s.method === "CARD" && s.cardLast4 !== "" && !/^\d{4}$/.test(s.cardLast4) ? "Card last 4 must be 4 digits." :
    s.method === "SPLIT" && (s.split.length < 2 || remaining !== 0 || splitRows.some((r) => r.minor <= 0)) ? "Split payments must add up to the total." :
    null;

  const change1 = (p: PosProduct, by: number) => {
    const current = s.lines.find((l) => l.variantId === p.id)?.quantity ?? 0;
    if (by > 0) {
      const r = addToCart(s.lines, p, by);
      if (r.blocked) onNotice(`No more ${p.name} in stock.`); else s.setLines(r.lines);
    } else s.setLines(setQuantity(s.lines, p, current + by));
  };

  const clearAll = () => { s.reset(data.branch.id); setError(null); setCustomDiscount(false); };

  const charge = async () => {
    if (blockReason) return;
    setBusy(true);
    setError(null);
    const payments =
      s.method === "SPLIT" ? splitRows.map((r) => ({ method: r.method, amount: fromMinor(r.minor) })) :
      [{ method: s.method as "CASH" | "TRANSFER" | "CARD", amount: fromMinor(totals.total), ...(s.method === "CARD" ? { cardBrand: s.cardBrand || undefined, cardLast4: s.cardLast4 || undefined } : {}) }];
    const result = await chargeSaleAction(slug, {
      branchId: data.branch.id,
      customerId: s.customer?.id ?? null,
      lines: s.lines,
      discount: s.discount.type === "NONE" ? { type: "NONE" } : s.discount.type === "PERCENT" ? { type: "PERCENT", value: Number(s.discount.value) } : { type: "FIXED", value: s.discount.value.trim() },
      payments,
      ...(s.method === "CASH" && s.tendered.trim() && tenderedMinor !== null && tenderedMinor > totals.total ? { cashTendered: fromMinor(tenderedMinor) } : {}),
    });
    setBusy(false);
    if (result.ok) {
      if (result.receipt) s.setCompleted(result.receipt);
      else { s.reset(data.branch.id); onNotice(`Sale ${result.receiptNumber} is complete, but its receipt could not be loaded. Open it from History & Refunds.`); }
      router.refresh();
      return;
    }
    setError(result.message ?? "The sale could not be completed.");
    router.refresh(); // pull fresh stock levels and prices
  };

  return (
    <aside aria-label="Current sale" className="sticky top-6 flex max-h-[calc(100vh-120px)] flex-col self-start overflow-y-auto rounded-2xl border bg-white shadow-card">
      <div className="flex shrink-0 items-center gap-3 border-b bg-surface px-5 py-4">
        <CustomerIcon />
        <CustomerPicker slug={slug} value={s.customer} onChange={s.setCustomer} canSearch={data.canSearchCustomers} canAdd={data.canAddCustomers} />
        <Button variant="ghost" size="sm" onClick={clearAll} disabled={empty && !s.customer}>Clear</Button>
      </div>

      {empty ? (
        <p className="px-5 py-6 text-center text-sm text-muted-foreground">The cart is empty. Tap a product or scan a barcode.</p>
      ) : (
        <ul className="min-h-[72px] flex-1 overflow-y-auto">
          {s.lines.map((l) => {
            const p = productsById.get(l.variantId);
            if (!p) return null;
            return (
              <li key={l.variantId} className="flex items-center gap-3 border-b px-5 py-4 last:border-b-0">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-[15px] font-semibold leading-tight">{p.name}</p>
                  <p className="text-xs text-muted-foreground">{money(p.price)} each</p>
                </div>
                <div className="flex items-center gap-2.5" role="group" aria-label={`Quantity for ${p.name}`}>
                  <button type="button" onClick={() => change1(p, -1)} aria-label={`Remove one ${p.name}`} className="grid h-8 w-8 place-items-center rounded-md border bg-surface hover:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">{l.quantity === 1 ? <Trash2 className="h-3.5 w-3.5" aria-hidden /> : <Minus className="h-3.5 w-3.5" aria-hidden />}</button>
                  <span className="w-5 text-center text-[13px] font-medium tabular" aria-live="polite">{l.quantity}</span>
                  <button type="button" onClick={() => change1(p, 1)} aria-label={`Add one ${p.name}`} className="grid h-8 w-8 place-items-center rounded-md border bg-surface hover:bg-muted focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"><Plus className="h-3.5 w-3.5" aria-hidden /></button>
                </div>
                <p className="w-24 text-right font-display text-[15px] font-semibold tabular">{money(p.price * l.quantity)}</p>
              </li>
            );
          })}
        </ul>
      )}

      <div className="shrink-0 border-y bg-surface px-5 py-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground">Discount</span>
          <div className="flex items-center gap-1.5" role="group" aria-label="Discount">
            <button type="button" className={chip(s.discount.type === "NONE" && !customDiscount)} onClick={() => { s.setDiscount({ type: "NONE" }); setCustomDiscount(false); }}>None</button>
            <button type="button" className={chip(s.discount.type === "PERCENT" && s.discount.value === "5" && !customDiscount)} onClick={() => { s.setDiscount({ type: "PERCENT", value: "5" }); setCustomDiscount(false); }}>5%</button>
            <button type="button" className={chip(s.discount.type === "PERCENT" && s.discount.value === "10" && !customDiscount)} onClick={() => { s.setDiscount({ type: "PERCENT", value: "10" }); setCustomDiscount(false); }}>10%</button>
            <button type="button" className={chip(customDiscount)} onClick={() => { setCustomDiscount(true); s.setDiscount({ type: "PERCENT", value: "" }); }}>Custom</button>
          </div>
        </div>
        {customDiscount ? (
          <div className="mt-2.5 flex items-center justify-end gap-2">
            <div className="flex gap-1.5" role="group" aria-label="Discount type">
              <button type="button" className={chip(s.discount.type === "PERCENT")} onClick={() => s.setDiscount({ type: "PERCENT", value: s.discount.type === "NONE" ? "" : s.discount.value })}>%</button>
              <button type="button" className={chip(s.discount.type === "FIXED")} onClick={() => s.setDiscount({ type: "FIXED", value: s.discount.type === "NONE" ? "" : s.discount.value })}>{data.currency}</button>
            </div>
            <Input className="h-8 w-28 text-right" inputMode="decimal" aria-label="Custom discount" placeholder="0" value={s.discount.type === "NONE" ? "" : s.discount.value} onChange={(e) => s.setDiscount({ type: s.discount.type === "FIXED" ? "FIXED" : "PERCENT", value: e.target.value })} />
          </div>
        ) : null}
        {data.maxCashierDiscountPct !== null ? <p className="mt-1.5 text-right text-[11px] text-muted-foreground">Up to {data.maxCashierDiscountPct}% without a manager.</p> : null}
      </div>

      <dl className="shrink-0 space-y-1.5 px-5 py-4 text-[13px]">
        <div className="flex justify-between text-muted-foreground"><dt>Subtotal</dt><dd className="tabular">{money(totals.subtotal)}</dd></div>
        <div className="flex justify-between text-muted-foreground"><dt>Discount</dt><dd className="tabular text-success-fg">-{money(totals.discountAmount)}</dd></div>
        <div className="flex justify-between text-muted-foreground"><dt>{data.tax.name} ({data.tax.rate}%){data.tax.inclusive ? " incl." : ""}</dt><dd className="tabular">{money(totals.taxAmount)}</dd></div>
        <div className="flex items-baseline justify-between border-t pt-3"><dt className="font-display text-lg">Total due</dt><dd className="font-display text-[26px] font-medium tabular">{money(totals.total)}</dd></div>
      </dl>

      <div className="shrink-0 border-t bg-surface px-5 py-4">
        <p className="mb-2 text-xs font-medium text-muted-foreground">Payment method</p>
        <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Payment method">
          {methods.map(({ value, label, icon: Icon }) => {
            const active = s.method === value;
            return (
              <button key={value} type="button" role="radio" aria-checked={active} onClick={() => { s.setMethod(value); if (value === "SPLIT" && s.split.length === 0) s.setSplit([{ id: 1, method: "CASH", amount: "" }, { id: 2, method: "TRANSFER", amount: "" }]); }}
                className={cn("flex h-11 items-center justify-center gap-2 rounded-lg border text-xs font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring", active ? "border-brand bg-brand-50 ring-1 ring-brand" : "border-input bg-white hover:bg-muted/50")}>
                <Icon className="h-4 w-4 text-brand" aria-hidden />{label}
              </button>
            );
          })}
        </div>

        {s.method === "CASH" && !empty ? (
          <div className="mt-3 space-y-2">
            <label htmlFor="tendered" className="text-xs font-medium text-muted-foreground">Cash received</label>
            <Input id="tendered" inputMode="decimal" placeholder={fromMinor(totals.total).replace(/\.00$/, "")} value={s.tendered} onChange={(e) => s.setTendered(e.target.value)} disabled={empty} />
            <div className="flex flex-wrap gap-1.5">{suggestCash(totals.total).map((v) => <button key={v} type="button" className={chip(false)} disabled={empty} onClick={() => s.setTendered(fromMinor(v).replace(/\.00$/, ""))}>{v === totals.total ? "Exact" : money(v)}</button>)}</div>
            {change > 0 ? <p className="text-sm font-semibold text-brand">Change due: {money(change)}</p> : null}
          </div>
        ) : null}

        {s.method === "TRANSFER" ? <p className="mt-3 text-xs text-muted-foreground">Confirm the customer&rsquo;s transfer has arrived in your account before you charge. Bank confirmation is simulated until a payment provider is connected.</p> : null}

        {s.method === "CARD" ? (
          <div className="mt-3 space-y-2">
            <p className="text-xs text-muted-foreground">No card terminal is connected, so the card payment is simulated. Never type a full card number here.{data.simulatedPayments ? " Test: a card ending 0002 is declined by the simulator." : ""}</p>
            <div className="grid grid-cols-2 gap-2">
              <Select value={s.cardBrand || "none"} onValueChange={(v) => s.setCard(v === "none" ? "" : v, s.cardLast4)}>
                <SelectTrigger className="h-9" aria-label="Card brand"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="none">Brand (optional)</SelectItem>{CARD_BRANDS.map((b) => <SelectItem key={b} value={b}>{b}</SelectItem>)}</SelectContent>
              </Select>
              <Input className="h-9" inputMode="numeric" maxLength={4} placeholder="Last 4 (optional)" aria-label="Card last four digits" value={s.cardLast4} onChange={(e) => s.setCard(s.cardBrand, e.target.value.replace(/\D/g, ""))} />
            </div>
          </div>
        ) : null}

        {s.method === "SPLIT" ? (
          <div className="mt-3 space-y-2">
            {s.split.map((r, i) => (
              <div key={r.id} className="grid grid-cols-[110px_1fr_auto] items-center gap-2">
                <Select value={r.method} onValueChange={(v) => s.setSplit(s.split.map((x) => (x.id === r.id ? { ...x, method: v as typeof r.method } : x)))}>
                  <SelectTrigger className="h-9" aria-label={`Payment ${i + 1} method`}><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="CASH">Cash</SelectItem><SelectItem value="TRANSFER">Transfer</SelectItem><SelectItem value="CARD">Card</SelectItem><SelectItem value="OTHER">Other</SelectItem></SelectContent>
                </Select>
                <Input className="h-9 text-right" inputMode="decimal" placeholder="0" aria-label={`Payment ${i + 1} amount`} value={r.amount} onChange={(e) => s.setSplit(s.split.map((x) => (x.id === r.id ? { ...x, amount: e.target.value } : x)))} />
                <Button variant="ghost" size="icon" aria-label={`Fill payment ${i + 1} with the remaining amount`} title="Fill remaining" disabled={remaining <= 0} onClick={() => s.setSplit(s.split.map((x) => (x.id === r.id ? { ...x, amount: fromMinor(Math.max(0, remaining) + (splitRows.find((y) => y.id === r.id)?.minor ?? 0)).replace(/\.00$/, "") } : x)))}>=</Button>
              </div>
            ))}
            <div className="flex items-center justify-between">
              <Button variant="ghost" size="sm" disabled={s.split.length >= 4} onClick={() => s.setSplit([...s.split, { id: Math.max(0, ...s.split.map((x) => x.id)) + 1, method: "CASH", amount: "" }])}><Plus />Add payment</Button>
              <span className={cn("text-xs font-semibold", remaining === 0 ? "text-success-fg" : "text-danger-fg")}>{remaining === 0 ? "Fully covered" : remaining > 0 ? `${money(remaining)} still to pay` : `${money(-remaining)} too much`}</span>
            </div>
          </div>
        ) : null}

        {error ? <div className="mt-3"><FormMessage>{error}</FormMessage></div> : null}
        {blockReason && !empty ? <p className="mt-3 text-xs text-muted-foreground" role="status">{blockReason}</p> : null}
        <Button type="button" size="lg" className="mt-4 h-12 w-full text-base" disabled={blockReason !== null} loading={busy} onClick={charge}>
          <CheckCircle2 aria-hidden />Charge {money(totals.total)}
        </Button>
      </div>
    </aside>
  );
}
