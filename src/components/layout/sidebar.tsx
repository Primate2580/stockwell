"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { mainNav, secondaryNav, type NavItem } from "@/config/nav";
import { Logo } from "./logo";
import { Avatar } from "@/components/ui/avatar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export type NavBadge = { count?: number; dot?: boolean };

export type SidebarProps = {
  /** URL prefix for every item, e.g. "/kora-apparel". */
  basePath: string;
  brandName?: string;
  business: { name: string; subtitle: string };
  collapsed: boolean;
  onToggle: () => void;
  /** Counts and dots, keyed by nav item key (e.g. { orders: { count: 19 } }). */
  badges?: Record<string, NavBadge>;
  /** Limit the menu to these keys. Pass the result of server-side permission checks. */
  visibleKeys?: string[];
  /** Optional control shown at the right of the footer, e.g. a sign-out button. */
  footerAction?: React.ReactNode;
};

function NavLink({ item, href, active, collapsed, badge }: { item: NavItem; href: string; active: boolean; collapsed: boolean; badge?: NavBadge }) {
  const Icon = item.icon;
  const link = (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex h-[34px] items-center rounded-lg text-[13px] font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
        collapsed ? "justify-center" : "gap-3 px-3",
        active ? "bg-brand-100 text-foreground" : "text-muted-foreground hover:bg-surface hover:text-foreground",
      )}
    >
      <Icon className={cn("h-[18px] w-[18px] shrink-0", active ? "text-brand" : "text-muted-foreground group-hover:text-foreground")} aria-hidden />
      {collapsed ? <span className="sr-only">{item.label}</span> : <span className="flex-1 truncate">{item.label}</span>}
      {badge?.count ? (
        collapsed ? (
          <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-warning-fg" aria-label={`${badge.count} pending`} />
        ) : (
          <span className="rounded-pill bg-warning-bg px-2 py-0.5 text-[11px] font-semibold leading-none text-warning-fg">{badge.count}</span>
        )
      ) : null}
      {badge?.dot ? <span className={cn("h-2 w-2 rounded-full bg-brand", collapsed && "absolute right-2 top-2")} aria-label="New notifications" /> : null}
    </Link>
  );
  if (!collapsed) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{item.label}</TooltipContent>
    </Tooltip>
  );
}

export function Sidebar({ basePath, brandName, business, collapsed, onToggle, badges = {}, visibleKeys, footerAction }: SidebarProps) {
  const pathname = usePathname();
  const allowed = (i: NavItem) => !visibleKeys || visibleKeys.includes(i.key);
  const renderItems = (items: NavItem[]) =>
    items.filter(allowed).map((item) => {
      const href = `${basePath}/${item.segment}`;
      const active = pathname === href || pathname.startsWith(`${href}/`);
      return <NavLink key={item.key} item={item} href={href} active={active} collapsed={collapsed} badge={badges[item.key]} />;
    });

  return (
    <aside
      aria-label="Main navigation"
      className={cn("sticky top-0 flex h-screen shrink-0 flex-col border-r bg-white transition-[width] duration-200", collapsed ? "w-16" : "w-[240px]")}
    >
      <div className={cn("flex h-14 shrink-0 items-center border-b", collapsed ? "justify-center" : "justify-between pl-3.5 pr-3")}>
        {collapsed ? (
          <button type="button" onClick={onToggle} aria-label="Expand sidebar" className="rounded-lg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
            <Logo size="sm" showName={false} name={brandName} />
          </button>
        ) : (
          <>
            <Logo size="sm" name={brandName} className="[&>span:last-child]:text-base" />
            <button type="button" onClick={onToggle} aria-label="Collapse sidebar" className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
              <PanelLeft className="h-4 w-4" />
            </button>
          </>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-2.5">
        <div className="space-y-1">{renderItems(mainNav)}</div>
        <div className="mx-0.5 my-2.5 border-t" />
        <div className="space-y-1">{renderItems(secondaryNav)}</div>
      </nav>

      <div className={cn("flex shrink-0 items-center gap-2.5 border-t", collapsed ? "justify-center p-3" : "px-3.5 py-3.5")}>
        <Avatar name={business.name} size={32} />
        {collapsed ? null : (
          <div className="min-w-0 leading-tight">
            <p className="truncate text-xs font-semibold">{business.name}</p>
            <p className="truncate text-[11px] text-muted-foreground">{business.subtitle}</p>
          </div>
        )}
        {collapsed ? null : footerAction ? <div className="ml-auto shrink-0">{footerAction}</div> : null}
      </div>
    </aside>
  );
}
