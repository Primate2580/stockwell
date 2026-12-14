"use client";
import * as React from "react";
import { SearchInput } from "@/components/ui/search-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQueryUpdater } from "@/lib/use-query-updater";
import type { HistoryQuery } from "@/server/validation/pos";

const statuses = [
  { value: "all", label: "All sales" }, { value: "COMPLETED", label: "Completed" }, { value: "PARTIALLY_REFUNDED", label: "Partly refunded" },
  { value: "REFUNDED", label: "Refunded" }, { value: "PENDING", label: "Pending" }, { value: "CANCELLED", label: "Cancelled" },
];

export function HistoryToolbar({ query }: { query: HistoryQuery }) {
  const { update } = useQueryUpdater();
  const [text, setText] = React.useState(query.q);
  const first = React.useRef(true);
  React.useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => update({ q: text.trim() || null }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only typing should retrigger
  }, [text]);
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-white p-4 shadow-card">
      <SearchInput wrapperClassName="flex-1" value={text} onChange={(e) => setText(e.target.value)} placeholder="Search by receipt number, customer name or phone…" aria-label="Search sales" />
      <Select value={query.status} onValueChange={(v) => update({ status: v === "all" ? null : v })}>
        <SelectTrigger aria-label="Status" className="h-9 w-[170px]"><SelectValue /></SelectTrigger>
        <SelectContent>{statuses.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}</SelectContent>
      </Select>
    </div>
  );
}
