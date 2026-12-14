import * as React from "react";
import Link from "next/link";
import { ListChecks } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Logo } from "@/components/layout/logo";
import { cn } from "@/lib/utils";
import type { NavItem } from "@/config/nav";

/** Sidebar variant used on the "Get started" checklist screen (Container-5 design). */
export function SetupSidebar({
  basePath, brandName, businessName, countryCode, items, footerAction,
}: { basePath: string; brandName: string; businessName: string; countryCode: string; items: NavItem[]; footerAction?: React.ReactNode }) {
  const row = "flex h-[34px] items-center gap-3 rounded-lg px-3 text-[13px] font-medium";
  return (
    <aside aria-label="Setup navigation" className="sticky top-0 flex h-screen w-[229px] shrink-0 flex-col border-r bg-white">
      <div className="flex h-[53px] shrink-0 items-center gap-2 border-b pl-3.5 pr-3">
        <Logo size="sm" name={brandName} className="[&>span:last-child]:text-base" />
        <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">{countryCode}</span>
      </div>
      <nav className="flex-1 px-2.5 py-4">
        <p className="mb-2 px-3 text-[11px] font-medium text-muted-foreground">Workspace</p>
        <div className="space-y-1">
          <span aria-current="page" className={cn(row, "bg-brand-100 text-foreground")}>
            <ListChecks className="h-[18px] w-[18px] text-brand" aria-hidden />Get started
          </span>
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.key} href={`${basePath}/${item.segment}`} className={cn(row, "text-muted-foreground hover:bg-surface hover:text-foreground")}>
                <Icon className="h-[18px] w-[18px]" aria-hidden />{item.label}
              </Link>
            );
          })}
        </div>
      </nav>
      <div className="flex shrink-0 items-center gap-2.5 border-t px-3.5 py-3.5">
        <Avatar name={businessName} size={32} />
        <div className="min-w-0 leading-tight">
          <p className="truncate text-xs font-semibold">{businessName}</p>
          <p className="truncate text-[11px] text-muted-foreground">Setup in progress</p>
        </div>
        {footerAction ? <div className="ml-auto shrink-0">{footerAction}</div> : null}
      </div>
    </aside>
  );
}
