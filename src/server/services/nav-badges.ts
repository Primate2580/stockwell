import "server-only";
import { can, type TenantContext } from "@/server/auth/permissions";
import { navRepository } from "@/server/repositories/nav";

export type NavBadges = Record<string, { count?: number; dot?: boolean }>;

/** Real counts for the sidebar: pending orders (if the member may see orders) and unread notifications. */
export async function getNavBadges(ctx: TenantContext): Promise<NavBadges> {
  const [orders, unread] = await Promise.all([
    can(ctx, "orders.view") ? navRepository.pendingOrders(ctx.businessId, ctx.branchIds) : Promise.resolve(0),
    navRepository.hasUnreadNotifications(ctx.businessId, ctx.userId),
  ]);
  const badges: NavBadges = {};
  if (orders > 0) badges.orders = { count: orders };
  if (unread) badges.notifications = { dot: true };
  return badges;
}
