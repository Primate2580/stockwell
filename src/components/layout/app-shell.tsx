"use client";
import * as React from "react";
import { useUiStore } from "@/stores/ui-store";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Sidebar, type SidebarProps } from "./sidebar";

/**
 * Authenticated layout: collapsible sidebar + content column. Pages render their own
 * <Topbar> so each screen can choose its header. Desktop only: below 1100px the page scrolls
 * sideways rather than reflowing, as agreed.
 */
export function AppShell({ children, ...sidebar }: { children: React.ReactNode } & Omit<SidebarProps, "collapsed" | "onToggle">) {
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggle = useUiStore((s) => s.toggleSidebar);

  React.useEffect(() => { void useUiStore.persist.rehydrate(); }, []);

  return (
    <TooltipProvider delayDuration={150}>
      <div className="flex min-h-screen min-w-[1100px] bg-background">
        <Sidebar {...sidebar} collapsed={collapsed} onToggle={toggle} />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </TooltipProvider>
  );
}
