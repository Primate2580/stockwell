import { mainNav, secondaryNav, type NavItem } from "@/config/nav";
import { can, type TenantContext } from "./permissions";

export const allNavItems: NavItem[] = [...mainNav, ...secondaryNav];

/** Items this member may see. The same check runs again on every page, so hiding is only a convenience. */
export function visibleNavItems(ctx: TenantContext, businessType?: string): NavItem[] {
  const press = businessType === "PRINTING_PRESS";
  const tillOnly = ctx.role === "CASHIER";
  return allNavItems.filter((item) => {
    if (item.kind && item.kind !== (press ? "press" : "store")) return false;
    if (tillOnly && item.key !== (press ? "paper" : "pos")) return false;
    return !item.permission || can(ctx, item.permission);
  });
}

/** Where a member lands inside a business: their first permitted menu item (cashiers land on Point of Sale). */
export function defaultSegment(ctx: TenantContext, businessType?: string): string {
  return visibleNavItems(ctx, businessType)[0]?.segment ?? "help";
}
