import { mainNav, secondaryNav, type NavItem } from "@/config/nav";
import { can, type TenantContext } from "./permissions";

export const allNavItems: NavItem[] = [...mainNav, ...secondaryNav];

/** Items this member may see. The same check runs again on every page, so hiding is only a convenience. */
export function visibleNavItems(ctx: TenantContext): NavItem[] {
  return allNavItems.filter((item) => !item.permission || can(ctx, item.permission));
}

/** Where a member lands inside a business: their first permitted menu item (cashiers land on Point of Sale). */
export function defaultSegment(ctx: TenantContext): string {
  return visibleNavItems(ctx)[0]?.segment ?? "help";
}
