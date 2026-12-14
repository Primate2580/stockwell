"use client";
import * as React from "react";
import { Pagination } from "@/components/ui/pagination";
import { SearchInput } from "@/components/ui/search-input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { useQueryUpdater } from "@/lib/use-query-updater";
import type { InventoryQuery } from "@/lib/inventory";

const ALL = "all";
const RESET = { q: null, category: null, stock: null, sort: null, move: null } as const;

const stockOptions = [
  { value: "all", label: "All stock states" }, { value: "in", label: "In stock" }, { value: "low", label: "Low stock" },
  { value: "out", label: "Out of stock" }, { value: "attention", label: "Low & out of stock" },
];
const sortOptions = [
  { value: "default", label: "Sort: Default" }, { value: "name", label: "Name (A–Z)" }, { value: "stock_asc", label: "Stock: low to high" },
  { value: "stock_desc", label: "Stock: high to low" }, { value: "price_asc", label: "Price: low to high" }, { value: "price_desc", label: "Price: high to low" },
  { value: "margin_desc", label: "Margin: high to low" },
];

/** Tabs plus the branch selector (right side of the tab row in the design). */
export function InventoryTabs({ tab, branches, selectedBranch }: { tab: InventoryQuery["tab"]; branches: { id: string; name: string }[]; selectedBranch: string | null }) {
  const { update } = useQueryUpdater();
  const label = selectedBranch ? branches.find((b) => b.id === selectedBranch)?.name : `All (${branches.map((b) => b.name).join(", ")})`;
  return (
    <div className="flex items-center justify-between border-b pb-2">
      <Tabs value={tab} onValueChange={(v) => update({ tab: v === "catalog" ? null : v, ...RESET })}>
        <TabsList aria-label="Inventory sections">
          <TabsTrigger value="catalog">Product Catalog</TabsTrigger>
          <TabsTrigger value="history">Stock History (In / Out)</TabsTrigger>
          <TabsTrigger value="transfers">Branch Transfers</TabsTrigger>
        </TabsList>
      </Tabs>
      {branches.length > 1 ? (
        <Select value={selectedBranch ?? ALL} onValueChange={(v) => update({ branch: v === ALL ? null : v })}>
          <SelectTrigger aria-label="Branch" className="h-8 w-auto max-w-[420px] gap-1.5 border-0 bg-transparent px-2 text-xs text-muted-foreground shadow-none">
            <span className="truncate">Branch: {label}</span>
          </SelectTrigger>
          <SelectContent align="end">
            <SelectItem value={ALL}>All branches</SelectItem>
            {branches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
          </SelectContent>
        </Select>
      ) : <span className="text-xs text-muted-foreground">Branch: {branches[0]?.name}</span>}
    </div>
  );
}

function useDebouncedSearch(initial: string) {
  const { update } = useQueryUpdater();
  const [text, setText] = React.useState(initial);
  const first = React.useRef(true);
  React.useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => update({ q: text.trim() || null }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- update changes with the URL; only typing should retrigger
  }, [text]);
  return [text, setText] as const;
}

export function CatalogToolbar({ query, categories }: { query: InventoryQuery; categories: { id: string; name: string }[] }) {
  const { update } = useQueryUpdater();
  const [text, setText] = useDebouncedSearch(query.q);
  const filtered = query.q || query.category || query.stock !== "all" || query.sort !== "default";
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-white p-4 shadow-card">
      <SearchInput wrapperClassName="flex-1" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search by product name, SKU, barcode, or supplier…" aria-label="Search products" />
      <Select value={query.category || ALL} onValueChange={(v) => update({ category: v === ALL ? null : v })}>
        <SelectTrigger aria-label="Category" className="h-9 w-[150px]"><SelectValue /></SelectTrigger>
        <SelectContent><SelectItem value={ALL}>All categories</SelectItem>{categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
      </Select>
      <Select value={query.stock} onValueChange={(v) => update({ stock: v === ALL ? null : v })}>
        <SelectTrigger aria-label="Stock state" className="h-9 w-[160px]"><SelectValue /></SelectTrigger>
        <SelectContent>{stockOptions.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
      </Select>
      <Select value={query.sort} onValueChange={(v) => update({ sort: v === "default" ? null : v })}>
        <SelectTrigger aria-label="Sort" className="h-9 w-[170px]"><SelectValue /></SelectTrigger>
        <SelectContent>{sortOptions.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
      </Select>
      {filtered ? <Button variant="ghost" size="sm" onClick={() => { setText(""); update({ ...RESET }); }}>Clear</Button> : null}
    </div>
  );
}

export function HistoryToolbar({ query }: { query: InventoryQuery }) {
  const { update } = useQueryUpdater();
  const [text, setText] = useDebouncedSearch(query.q);
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-white p-4 shadow-card">
      <SearchInput wrapperClassName="flex-1" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search by product name or SKU…" aria-label="Search stock history" />
      <SegmentedControl label="Direction" value={query.move} onChange={(v) => update({ move: v === "all" ? null : v })} options={[{ value: "all", label: "All" }, { value: "in", label: "Stock in" }, { value: "out", label: "Stock out" }]} />
    </div>
  );
}

export function PagedFooter({ page, pageSize, total, noun }: { page: number; pageSize: number; total: number; noun: string }) {
  const { update } = useQueryUpdater();
  return <Pagination page={page} pageSize={pageSize} total={total} noun={noun} onPageChange={(p) => update({ page: p === 1 ? null : String(p) })} />;
}

export function ShowAttentionButton() {
  const { update } = useQueryUpdater();
  return <Button variant="outline" size="sm" className="bg-white" onClick={() => update({ tab: null, stock: "attention", q: null, category: null })}>Show low &amp; out of stock</Button>;
}
