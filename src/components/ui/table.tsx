import * as React from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

/** Bordered, rounded table surface. Scrolls horizontally inside itself, never the page. */
export function TableShell({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("overflow-hidden rounded-xl border bg-card shadow-card", className)}>{children}</div>;
}

export const Table = React.forwardRef<HTMLTableElement, React.HTMLAttributes<HTMLTableElement>>(({ className, ...props }, ref) => (
  <div className="w-full overflow-x-auto">
    <table ref={ref} className={cn("w-full caption-bottom border-collapse text-[13px]", className)} {...props} />
  </div>
));
Table.displayName = "Table";

export const TableHeader = ({ className, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) => (
  <thead className={cn("bg-surface [&_tr]:border-b", className)} {...props} />
);
export const TableBody = ({ className, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) => (
  <tbody className={cn("[&_tr:last-child]:border-0", className)} {...props} />
);
export const TableRow = ({ className, ...props }: React.HTMLAttributes<HTMLTableRowElement>) => (
  <tr className={cn("border-b transition-colors hover:bg-surface/70", className)} {...props} />
);
export const TableHead = ({ className, ...props }: React.ThHTMLAttributes<HTMLTableCellElement>) => (
  <th className={cn("h-11 whitespace-nowrap px-3.5 text-left align-middle text-xs font-medium text-muted-foreground", className)} {...props} />
);
export const TableCell = ({ className, ...props }: React.TdHTMLAttributes<HTMLTableCellElement>) => (
  <td className={cn("px-3.5 py-3 align-middle", className)} {...props} />
);

export type SortDirection = "asc" | "desc" | null;

/** Header cell that toggles sorting. The parent owns the state (URL search params in the app). */
export function SortableHead({
  children, direction, onSort, className, align = "left",
}: { children: React.ReactNode; direction: SortDirection; onSort: () => void; className?: string; align?: "left" | "right" }) {
  const Icon = direction === "asc" ? ArrowUp : direction === "desc" ? ArrowDown : ChevronsUpDown;
  return (
    <TableHead className={cn(align === "right" && "text-right", className)} aria-sort={direction === "asc" ? "ascending" : direction === "desc" ? "descending" : "none"}>
      <button type="button" onClick={onSort} className={cn("inline-flex items-center gap-1 hover:text-foreground", align === "right" && "flex-row-reverse")}>
        {children}
        <Icon className={cn("h-3 w-3", direction ? "text-foreground" : "opacity-50")} aria-hidden />
      </button>
    </TableHead>
  );
}

export function TableFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex items-center justify-between gap-4 border-t bg-surface px-4 py-3", className)} {...props} />;
}
