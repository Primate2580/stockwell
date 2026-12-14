"use client";
import * as React from "react";
import { Download, FileUp, Plus, Repeat2 } from "lucide-react";
import { Topbar, TopbarTitle } from "@/components/layout/topbar";
import { Button } from "@/components/ui/button";
import { useInventory } from "./inventory-provider";

export function InventoryTopbar({ perms, exportHref }: { perms: { manage: boolean; transfer: boolean; import: boolean }; exportHref: string }) {
  const { openProduct, openTransfer, openImport } = useInventory();
  return (
    <Topbar
      left={<TopbarTitle>Inventory &amp; Stock Control</TopbarTitle>}
      right={
        <>
          {perms.import ? <Button variant="outline" size="md" onClick={openImport}><FileUp />Import CSV</Button> : null}
          <Button asChild variant="outline" size="md"><a href={exportHref} download><Download />Export CSV</a></Button>
          {perms.transfer ? <Button variant="outline" size="md" onClick={openTransfer}><Repeat2 />Transfer stock</Button> : null}
          {perms.manage ? <Button size="md" onClick={() => openProduct(null)}><Plus />Add product</Button> : null}
        </>
      }
    />
  );
}
