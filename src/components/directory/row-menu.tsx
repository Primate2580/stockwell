"use client";
import * as React from "react";
import { MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export type RowMenuItem = { label: string; icon?: React.ReactNode; onSelect: () => void; danger?: boolean; separatorBefore?: boolean };

/** The "⋯" menu at the end of a table row. Returns nothing when the member may do none of the actions. */
export function RowMenu({ label, items }: { label: string; items: RowMenuItem[] }) {
  if (items.length === 0) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={label}><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {items.map((i) => (
          <React.Fragment key={i.label}>
            {i.separatorBefore ? <DropdownMenuSeparator /> : null}
            <DropdownMenuItem onSelect={i.onSelect} className={i.danger ? "text-danger-fg" : undefined}>{i.icon}{i.label}</DropdownMenuItem>
          </React.Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
