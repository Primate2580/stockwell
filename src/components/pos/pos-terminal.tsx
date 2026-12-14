"use client";
import * as React from "react";
import { ScanBarcode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/search-input";
import { addToCart } from "@/lib/pos";
import { useOnline } from "@/lib/use-online";
import { cn } from "@/lib/utils";
import { usePosStore } from "@/stores/pos-store";
import type { PosTerminalData } from "@/server/services/pos";
import { CartPanel } from "./cart-panel";
import { ProductTile } from "./product-tile";
import { SaleCompleteDialog } from "./sale-complete-dialog";
import { ScanDialog, findByCode } from "./scan-dialog";

const PAGE = 60;

export function PosTerminal({ data, slug }: { data: PosTerminalData; slug: string }) {
  const online = useOnline();
  const branchId = usePosStore((s) => s.branchId);
  const lines = usePosStore((s) => s.lines);
  const completed = usePosStore((s) => s.completed);
  const setScanOpen = usePosStore((s) => s.setScanOpen);
  const [search, setSearch] = React.useState("");
  const [category, setCategory] = React.useState<string | null>(null);
  const [shown, setShown] = React.useState(PAGE);
  const [notice, setNotice] = React.useState<string | null>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const noticeTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // A different branch means a different stock room: start a clean sale.
  React.useEffect(() => { if (branchId !== data.branch.id) usePosStore.getState().reset(data.branch.id); }, [branchId, data.branch.id]);

  const productsById = React.useMemo(() => new Map(data.products.map((p) => [p.id, p])), [data.products]);
  const inCart = React.useMemo(() => new Map(lines.map((l) => [l.variantId, l.quantity])), [lines]);

  const say = React.useCallback((text: string) => {
    setNotice(text);
    clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(null), 3500);
  }, []);

  const add = React.useCallback((p: PosTerminalData["products"][number]): boolean => {
    const { lines: current, setLines } = usePosStore.getState();
    const r = addToCart(current, p);
    if (r.blocked) { say(`No more ${p.name} in stock.`); return false; }
    setLines(r.lines);
    return true;
  }, [say]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.products.filter((p) => (!category || p.categoryId === category) && (!q || p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || (p.barcode ?? "").includes(q)));
  }, [data.products, search, category]);

  React.useEffect(() => setShown(PAGE), [search, category]);

  const onSearchEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter" || !search.trim()) return;
    e.preventDefault();
    const exact = findByCode(data.products, search);
    const target = exact ?? (filtered.length === 1 ? filtered[0] : undefined);
    if (target) { if (add(target)) say(`Added ${target.name}`); setSearch(""); }
    else say(filtered.length === 0 ? `No product matches "${search.trim()}".` : "Several products match. Tap the one you want.");
  };

  const newSale = () => { usePosStore.getState().reset(data.branch.id); searchRef.current?.focus(); };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_498px] gap-6 p-6">
      <section aria-label="Products">
        <div className="flex gap-3">
          <SearchInput ref={searchRef} wrapperClassName="flex-1" className="h-11" value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={onSearchEnter} placeholder="Search product name, SKU, or scan barcode…" aria-label="Search products" autoFocus />
          <Button variant="outline" className="h-11" onClick={() => setScanOpen(true)}><ScanBarcode />Quick scan</Button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2.5" role="group" aria-label="Categories">
          {[{ id: null, name: "All items" }, ...data.categories].map((c) => (
            <button key={c.id ?? "all"} type="button" aria-pressed={category === c.id} onClick={() => setCategory(c.id)}
              className={cn("h-9 rounded-pill border px-4 text-xs font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring", category === c.id ? "border-brand bg-brand text-white" : "border-input bg-white hover:bg-surface")}>
              {c.name}
            </button>
          ))}
        </div>
        <p className="sr-only" role="status" aria-live="polite">{notice}</p>
        {notice ? <p className="mt-3 rounded-lg bg-surface px-3 py-2 text-xs text-muted-foreground">{notice}</p> : null}

        {filtered.length === 0 ? (
          <p className="mt-16 text-center text-sm text-muted-foreground">{data.products.length === 0 ? "No products to sell yet. Add products in Inventory." : "No products match your search."}</p>
        ) : (
          <>
            <div className="mt-5 grid grid-cols-3 gap-4">
              {filtered.slice(0, shown).map((p) => <ProductTile key={p.id} product={p} currency={data.currency} inCart={inCart.get(p.id) ?? 0} onAdd={add} />)}
            </div>
            {filtered.length > shown ? <div className="mt-5 text-center"><Button variant="outline" onClick={() => setShown((n) => n + PAGE)}>Show more ({filtered.length - shown} left)</Button></div> : null}
          </>
        )}
      </section>

      <CartPanel data={data} slug={slug} online={online} productsById={productsById} onNotice={say} />
      <ScanDialog products={data.products} onAdd={add} />
      <SaleCompleteDialog receipt={completed} slug={slug} onNewSale={newSale} />
    </div>
  );
}

