"use client";
import * as React from "react";
import { SearchInput } from "@/components/ui/search-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQueryUpdater } from "@/lib/use-query-updater";

/** Search box that writes to ?q= after a short pause. */
export function UrlSearch({ initial, placeholder, label }: { initial: string; placeholder: string; label: string }) {
  const { update } = useQueryUpdater();
  const [text, setText] = React.useState(initial);
  const first = React.useRef(true);
  React.useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => update({ q: text.trim() || null }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only typing should retrigger
  }, [text]);
  return <SearchInput wrapperClassName="flex-1" value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} aria-label={label} />;
}

/** Select that writes its value to a query parameter; choosing the default value removes the parameter. */
export function UrlSelect({ param, value, defaultValue, options, label, width = 160 }: { param: string; value: string; defaultValue: string; options: { value: string; label: string }[]; label: string; width?: number }) {
  const { update } = useQueryUpdater();
  return (
    <Select value={value} onValueChange={(v) => update({ [param]: v === defaultValue ? null : v })}>
      <SelectTrigger aria-label={label} className="h-9" style={{ width }}><SelectValue /></SelectTrigger>
      <SelectContent>{options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
    </Select>
  );
}
