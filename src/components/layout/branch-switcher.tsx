"use client";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

export type BranchOption = { id: string; name: string };

/** "All branches (3)" chip. value === null means every branch the member may access. */
export function BranchSwitcher({ branches, value, onChange }: { branches: BranchOption[]; value: string | null; onChange: (id: string | null) => void }) {
  const current = branches.find((b) => b.id === value);
  const label = current ? current.name : `All branches (${branches.length})`;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-muted px-3 text-xs font-medium text-foreground hover:bg-border/70 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
        {label}
        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-[14rem]">
        <DropdownMenuLabel>Show data for</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => onChange(null)}>
          <Check className={cn("text-brand", value !== null && "opacity-0")} /> All branches
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {branches.map((b) => (
          <DropdownMenuItem key={b.id} onSelect={() => onChange(b.id)}>
            <Check className={cn("text-brand", value !== b.id && "opacity-0")} /> {b.name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
