"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, ScanBarcode } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useOnline } from "@/lib/use-online";
import { cn } from "@/lib/utils";
import { usePosStore } from "@/stores/pos-store";

import { SignOutButton } from "@/components/auth/sign-out-button";

export function PosHeader({
  backHref, title, branchId, branches, cashierName, tab, canSell, canHistory, tillOnly,
}: { backHref: string; title: string; branchId: string; branches: { id: string; name: string }[]; cashierName: string; tab: "sale" | "history"; canSell: boolean; canHistory: boolean; tillOnly?: boolean }) {
  const online = useOnline();
  const router = useRouter();
  const pathname = usePathname();
  const setScanOpen = usePosStore((s) => s.setScanOpen);
  const branch = branches.find((b) => b.id === branchId);
  const link = (active: boolean) => cn("rounded-md px-4 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring", active ? "bg-white text-foreground shadow-card" : "text-muted-foreground hover:text-foreground");

  return (
    <header className="flex items-center justify-between border-b bg-white px-6 py-3.5">
      <div className="flex items-center gap-4">
        {tillOnly ? <SignOutButton variant="icon" /> : <Button asChild variant="outline" size="icon" className="h-10 w-10"><Link href={backHref} aria-label="Back to the dashboard"><ArrowLeft className="h-4 w-4" /></Link></Button>}
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-[17px] font-medium leading-tight">{title}</h1>
            <Badge tone={online ? "mint" : "danger"} size="sm">{online ? "Online" : "Offline"}</Badge>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {branches.length > 1 ? (
              <Select value={branchId} onValueChange={(v) => router.replace(`${pathname}?branch=${v}${tab === "history" ? "&tab=history" : ""}`)}>
                <SelectTrigger aria-label="Branch" className="h-6 w-auto gap-1 border-0 bg-transparent px-0 text-xs text-muted-foreground shadow-none"><SelectValue /></SelectTrigger>
                <SelectContent>{branches.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
              </Select>
            ) : <span>{branch?.name}</span>}
            <span aria-hidden>·</span><span>{cashierName}</span>
          </div>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <nav aria-label="Point of sale sections" className="flex rounded-lg border bg-surface p-1">
          {canSell ? <Link href={`${pathname}?branch=${branchId}`} className={link(tab === "sale")} aria-current={tab === "sale" ? "page" : undefined}>New Sale</Link> : null}
          {canHistory ? <Link href={`${pathname}?tab=history&branch=${branchId}`} className={link(tab === "history")} aria-current={tab === "history" ? "page" : undefined}>History &amp; Refunds</Link> : null}
        </nav>
        {tab === "sale" && canSell ? <Button variant="outline" onClick={() => setScanOpen(true)}><ScanBarcode />Scan barcode</Button> : null}
      </div>
    </header>
  );
}
