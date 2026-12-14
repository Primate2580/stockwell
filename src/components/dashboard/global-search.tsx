"use client";
import * as React from "react";
import Link from "next/link";
import { SearchInput } from "@/components/ui/search-input";
import { searchAction } from "@/app/(app)/[businessSlug]/search-actions";
import type { SearchGroup } from "@/server/services/search";

/** Top-bar search: debounced lookups of orders, products and customers. Press ⌘K / Ctrl+K to focus. */
export function GlobalSearch({ slug }: { slug: string }) {
  const [query, setQuery] = React.useState("");
  const [groups, setGroups] = React.useState<SearchGroup[]>([]);
  const [state, setState] = React.useState<"idle" | "loading" | "done" | "error">("idle");
  const [open, setOpen] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const requestId = React.useRef(0);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); inputRef.current?.focus(); }
      if (e.key === "Escape") { setOpen(false); inputRef.current?.blur(); }
    };
    const onClick = (e: MouseEvent) => { if (!wrapRef.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("mousedown", onClick); };
  }, []);

  React.useEffect(() => {
    const q = query.trim();
    if (q.length < 2) { setGroups([]); setState("idle"); return; }
    const id = ++requestId.current;
    setState("loading");
    const t = setTimeout(async () => {
      try {
        const result = await searchAction(slug, q);
        if (id !== requestId.current) return; // a newer search is running
        setGroups(result);
        setState("done");
      } catch {
        if (id === requestId.current) setState("error");
      }
    }, 250);
    return () => clearTimeout(t);
  }, [query, slug]);

  return (
    <div ref={wrapRef} className="relative w-[413px]">
      <SearchInput
        ref={inputRef} shortcut="⌘K" value={query} role="combobox" aria-expanded={open} aria-label="Search orders, products, customers, or receipts"
        placeholder="Search orders, products, customers, or receipts..."
        onChange={(e) => { setQuery(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
      />
      {open && query.trim().length >= 2 ? (
        <div className="absolute left-0 right-0 top-11 z-40 max-h-[420px] overflow-y-auto rounded-xl border bg-white p-2 shadow-pop">
          {state === "loading" ? <p className="px-3 py-2 text-xs text-muted-foreground">Searching…</p> : null}
          {state === "error" ? <p role="alert" className="px-3 py-2 text-xs text-danger-fg">Search failed. Try again.</p> : null}
          {state === "done" && groups.length === 0 ? <p className="px-3 py-2 text-xs text-muted-foreground">No matches for “{query.trim()}”.</p> : null}
          {groups.map((g) => (
            <div key={g.label} className="py-1">
              <p className="px-3 py-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">{g.label}</p>
              {g.hits.map((h) => (
                <Link key={h.id} href={h.href} onClick={() => setOpen(false)} className="flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-[13px] hover:bg-surface focus-visible:bg-surface focus-visible:outline-hidden">
                  <span className="truncate font-medium">{h.title}</span>
                  {h.subtitle ? <span className="shrink-0 truncate text-xs text-muted-foreground">{h.subtitle}</span> : null}
                </Link>
              ))}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
