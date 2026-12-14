"use client";
import * as React from "react";
import { ChevronDown, Plus, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchInput } from "@/components/ui/search-input";
import { addCustomerAction, findCustomersAction } from "@/app/(app)/[businessSlug]/pos/actions";
import type { CustomerHit } from "@/server/services/pos";

/** "Walk-in Customer" by default; staff can look up an existing customer or add one on the spot. */
export function CustomerPicker({ slug, value, onChange, canSearch, canAdd }: { slug: string; value: CustomerHit | null; onChange: (c: CustomerHit | null) => void; canSearch: boolean; canAdd: boolean }) {
  const [open, setOpen] = React.useState(false);
  const [q, setQ] = React.useState("");
  const [hits, setHits] = React.useState<CustomerHit[]>([]);
  const [adding, setAdding] = React.useState(false);
  const [form, setForm] = React.useState({ name: "", phone: "", email: "" });
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const wrap = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const close = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, []);

  React.useEffect(() => {
    if (!open || !canSearch || q.trim().length < 2) { setHits([]); return; }
    let cancelled = false;
    const t = setTimeout(async () => { const r = await findCustomersAction(slug, q); if (!cancelled) setHits(r); }, 250);
    return () => { cancelled = true; clearTimeout(t); };
  }, [q, open, canSearch, slug]);

  const choose = (c: CustomerHit | null) => { onChange(c); setOpen(false); setQ(""); setAdding(false); };

  const save = async () => {
    setBusy(true);
    setError(null);
    const r = await addCustomerAction(slug, form);
    setBusy(false);
    if (r.ok) { setForm({ name: "", phone: "", email: "" }); choose(r.customer); }
    else setError(r.fieldErrors ? Object.values(r.fieldErrors)[0] ?? r.message ?? "Check the details." : r.message ?? "Could not add the customer.");
  };

  return (
    <div ref={wrap} className="relative flex-1">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open}
        className="flex h-10 w-full items-center justify-between rounded-[10px] border border-input bg-white px-3.5 text-[13px] shadow-card focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
        <span className="truncate">{value ? `${value.name}${value.phone ? ` · ${value.phone}` : ""}` : "Walk-in Customer"}</span>
        <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden />
      </button>
      {open ? (
        <div className="absolute left-0 right-0 top-12 z-30 rounded-xl border bg-white p-2 shadow-pop">
          {canSearch ? <SearchInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone or email…" aria-label="Search customers" autoFocus /> : null}
          <ul className="mt-2 max-h-52 overflow-y-auto">
            <li><button type="button" onClick={() => choose(null)} className="w-full rounded-md px-3 py-2 text-left text-[13px] hover:bg-surface">Walk-in Customer</button></li>
            {hits.map((c) => (
              <li key={c.id}><button type="button" onClick={() => choose(c)} className="flex w-full items-center justify-between gap-3 rounded-md px-3 py-2 text-left text-[13px] hover:bg-surface"><span className="truncate font-medium">{c.name}</span><span className="shrink-0 text-xs text-muted-foreground">{c.phone ?? c.city ?? ""}</span></button></li>
            ))}
            {canSearch && q.trim().length >= 2 && hits.length === 0 ? <li className="px-3 py-2 text-xs text-muted-foreground">No customers found.</li> : null}
          </ul>
          {canAdd ? (
            adding ? (
              <div className="mt-2 space-y-2 border-t pt-3">
                <Input placeholder="Full name" aria-label="Customer name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                <Input placeholder="Phone (optional)" aria-label="Customer phone" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                <Input placeholder="Email (optional)" aria-label="Customer email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                {error ? <p role="alert" className="text-xs text-danger-fg">{error}</p> : null}
                <div className="flex justify-end gap-2"><Button variant="ghost" size="sm" onClick={() => setAdding(false)}>Cancel</Button><Button size="sm" onClick={save} loading={busy}>Save customer</Button></div>
              </div>
            ) : (
              <button type="button" onClick={() => setAdding(true)} className="mt-2 flex w-full items-center gap-2 border-t px-3 pt-3 text-left text-[13px] font-medium text-brand"><Plus className="h-4 w-4" aria-hidden />Add new customer</button>
            )
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export const CustomerIcon = () => <UserRound className="h-4 w-4 text-brand" aria-hidden />;
