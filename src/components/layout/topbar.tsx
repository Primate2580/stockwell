import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * 56px bar at the top of the content column. Two layouts from the designs:
 *  - Overview: search on the left, branch switcher and "Open POS" on the right.
 *  - Inventory: page title on the left, action buttons on the right.
 */
export function Topbar({ left, right, className }: { left?: React.ReactNode; right?: React.ReactNode; className?: string }) {
  return (
    <header className={cn("sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b bg-white px-6", className)}>
      <div className="flex min-w-0 flex-1 items-center">{left}</div>
      {right ? <div className="flex shrink-0 items-center gap-2">{right}</div> : null}
    </header>
  );
}

export function TopbarTitle({ children }: { children: React.ReactNode }) {
  return <h1 className="truncate font-display text-[15px] font-semibold tracking-tight">{children}</h1>;
}
