import "server-only";
import { db } from "@/lib/db";

/** Counts behind the sidebar badges. Every query is scoped by businessId (and branch access where relevant). */
export const navRepository = {
  pendingOrders: (businessId: string, branchIds: string[] | null) =>
    db.order.count({ where: { businessId, status: "PENDING", ...(branchIds ? { branchId: { in: branchIds } } : {}) } }),

  hasUnreadNotifications: async (businessId: string, userId: string): Promise<boolean> => {
    const n = await db.notification.count({ where: { businessId, readAt: null, OR: [{ userId: null }, { userId }] }, take: 1 });
    return n > 0;
  },
};
