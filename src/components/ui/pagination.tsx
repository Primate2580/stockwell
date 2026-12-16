"use client";
import { cn } from "@/lib/utils";
import { Button } from "./button";

/** Three consecutive page buttons around the current page, as in the design ("1 2 3"). */
function pageWindow(page: number, pageCount: number): number[] {
  const size = Math.min(3, pageCount);
  const start = Math.max(1, Math.min(page - 1, pageCount - size + 1));
  return Array.from({ length: size }, (_, i) => start + i);
}

export type PaginationProps = {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  noun?: string;
};

/** "Showing 1–4 of 486 products" plus Previous / numbered pages / Next. */
export function Pagination({ page, pageSize, total, onPageChange, noun = "items" }: PaginationProps) {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex items-center justify-between gap-4">
      <p className="text-xs text-muted-foreground">
        {total === 0 ? `No ${noun} to show` : `Showing ${from}–${to} of ${total.toLocaleString("en-NG")} ${noun}`}
      </p>
      <nav className="flex items-center gap-1.5" aria-label="Pagination">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Previous</Button>
        {pageWindow(page, pageCount).map((n) => (
          <Button
            key={n} size="icon" variant={n === page ? "primary" : "outline"}
            className={cn("text-xs", n !== page && "text-foreground")} aria-current={n === page ? "page" : undefined}
            onClick={() => onPageChange(n)}
          >{n}</Button>
        ))}
        <Button variant="outline" size="sm" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}>Next</Button>
      </nav>
    </div>
  );
}
