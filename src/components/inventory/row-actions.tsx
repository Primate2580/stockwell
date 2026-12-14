"use client";
import * as React from "react";
import { MoreHorizontal, Pencil, SlidersHorizontal, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { CatalogRow } from "@/server/services/inventory";
import { useInventory } from "./inventory-provider";

export function RowActions({ row, perms }: { row: CatalogRow; perms: { manage: boolean; adjust: boolean } }) {
  const { openProduct, openAdjust, openDelete } = useInventory();
  if (!perms.manage && !perms.adjust) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Actions for ${row.name}`}><MoreHorizontal className="h-4 w-4" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {perms.manage ? <DropdownMenuItem onSelect={() => openProduct(row.productId)}><Pencil className="h-4 w-4" />Edit product</DropdownMenuItem> : null}
        {perms.adjust ? <DropdownMenuItem onSelect={() => openAdjust(row)}><SlidersHorizontal className="h-4 w-4" />Adjust stock</DropdownMenuItem> : null}
        {perms.manage ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => openDelete(row)} className="text-danger-fg"><Trash2 className="h-4 w-4" />Delete product</DropdownMenuItem>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
