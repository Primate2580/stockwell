"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FormMessage } from "@/components/auth/auth-card";

type Result = { ok: true } | { ok: false; message?: string };

/** "Are you sure?" dialog. `action` returns the server action result; errors are shown in the dialog. */
export function ConfirmDialog({ open, onClose, title, description, confirmLabel, danger = true, action }: {
  open: boolean; onClose: () => void; title: string; description: string; confirmLabel: string; danger?: boolean; action: () => Promise<Result>;
}) {
  const router = useRouter();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const go = async () => {
    setBusy(true);
    setError(null);
    const r = await action();
    setBusy(false);
    if (r.ok) { onClose(); router.refresh(); } else setError(r.message ?? "That did not work. Please try again.");
  };
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) { setError(null); onClose(); } }}>
      <DialogContent>
        <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader>
        {error ? <FormMessage>{error}</FormMessage> : null}
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant={danger ? "danger" : "primary"} onClick={go} loading={busy}>{confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
