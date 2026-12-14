"use client";
import * as React from "react";
import type { CatalogRow } from "@/server/services/inventory";
import type { BranchOption } from "@/components/layout/branch-switcher";
import { AdjustDialog } from "./adjust-dialog";
import { DeleteDialog } from "./delete-dialog";
import { ImportDialog } from "./import-dialog";
import { ProductSheet } from "./product-sheet";
import { TransferDialog } from "./transfer-dialog";

export type InventoryShared = {
  slug: string;
  currency: string;
  branches: BranchOption[];
  selectedBranch: string | null;
  categories: { id: string; name: string }[];
  suppliers: { id: string; name: string }[];
};

type Api = {
  shared: InventoryShared;
  openProduct: (productId: string | null) => void;
  openAdjust: (row: CatalogRow) => void;
  openDelete: (row: CatalogRow) => void;
  openTransfer: () => void;
  openImport: () => void;
};

const Ctx = React.createContext<Api | null>(null);

export function useInventory(): Api {
  const api = React.useContext(Ctx);
  if (!api) throw new Error("useInventory must be used inside <InventoryProvider>");
  return api;
}

/** Owns every inventory dialog so the top bar buttons and the row menus can open them. */
export function InventoryProvider({ shared, children }: { shared: InventoryShared; children: React.ReactNode }) {
  const [product, setProduct] = React.useState<{ id: string | null } | null>(null);
  const [adjust, setAdjust] = React.useState<CatalogRow | null>(null);
  const [del, setDel] = React.useState<CatalogRow | null>(null);
  const [transfer, setTransfer] = React.useState(false);
  const [importing, setImporting] = React.useState(false);

  const api = React.useMemo<Api>(() => ({
    shared,
    openProduct: (id) => setProduct({ id }),
    openAdjust: setAdjust,
    openDelete: setDel,
    openTransfer: () => setTransfer(true),
    openImport: () => setImporting(true),
  }), [shared]);

  return (
    <Ctx.Provider value={api}>
      {children}
      <ProductSheet open={product !== null} productId={product?.id ?? null} onClose={() => setProduct(null)} shared={shared} />
      <AdjustDialog row={adjust} onClose={() => setAdjust(null)} shared={shared} />
      <DeleteDialog row={del} onClose={() => setDel(null)} slug={shared.slug} />
      <TransferDialog open={transfer} onClose={() => setTransfer(false)} shared={shared} />
      <ImportDialog open={importing} onClose={() => setImporting(false)} shared={shared} />
    </Ctx.Provider>
  );
}
