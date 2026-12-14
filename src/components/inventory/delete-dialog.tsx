"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { CatalogRow } from "@/server/services/inventory";
import { FormMessage } from "@/components/auth/auth-card";
import { deleteProductAction } from "@/app/(app)/[businessSlug]/(workspace)/inventory/actions";

export function DeleteDialog({ row, onClose, slug }: { row: CatalogRow | null; onClose: () => void; slug: string }) {
  const router = useRouter();
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const confirm = async () => {
    if (!row) return;
    setBusy(true);
    setError(null);
    const result = await deleteProductAction(slug, row.productId);
    setBusy(false);
    if (result.ok) { onClose(); router.refresh(); } else setError(result.message ?? "Could not delete the product.");
  };

  return (
    <Dialog open={row !== null} onOpenChange={(o) => { if (!o) { setError(null); onClose(); } }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {row?.name}?</DialogTitle>
          <DialogDescription>
            This removes the product and all of its variants from your catalogue and the point of sale. Past sales and stock history are kept.
          </DialogDescription>
        </DialogHeader>
        {error ? <FormMessage>{error}</FormMessage> : null}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant="danger" onClick={confirm} loading={busy}>Delete product</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
