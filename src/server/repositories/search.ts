import "server-only";
import { db } from "@/lib/db";

/** Small, capped lookups behind the global search box. Always scoped by businessId (and branch for orders). */
export const searchRepository = {
  orders: (businessId: string, branchIds: string[] | null, q: string) =>
    db.order.findMany({
      where: { businessId, receiptNumber: { contains: q, mode: "insensitive" }, ...(branchIds ? { branchId: { in: branchIds } } : {}) },
      orderBy: { createdAt: "desc" },
      take: 4,
      select: { id: true, receiptNumber: true, total: true, status: true },
    }),

  products: (businessId: string, q: string) =>
    db.productVariant.findMany({
      where: {
        businessId, isActive: true, product: { archivedAt: null },
        OR: [{ sku: { contains: q, mode: "insensitive" } }, { barcode: { contains: q } }, { product: { name: { contains: q, mode: "insensitive" } } }],
      },
      orderBy: { product: { name: "asc" } },
      take: 4,
      select: { id: true, sku: true, name: true, product: { select: { name: true } } },
    }),

  customers: (businessId: string, q: string) =>
    db.customer.findMany({
      where: { businessId, OR: [{ name: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }, { email: { contains: q, mode: "insensitive" } }] },
      orderBy: { name: "asc" },
      take: 4,
      select: { id: true, name: true, phone: true, city: true },
    }),
};
