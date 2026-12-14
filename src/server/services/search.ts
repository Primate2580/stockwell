import "server-only";
import { z } from "zod";
import { can, type TenantContext } from "@/server/auth/permissions";
import { searchRepository as repo } from "@/server/repositories/search";

const querySchema = z.string().trim().min(2).max(60);

export type SearchHit = { id: string; title: string; subtitle: string | null; href: string };
export type SearchGroup = { label: string; hits: SearchHit[] };

/** Orders by receipt number, products by name/SKU/barcode, customers by name/phone/email, limited to what the member may see. */
export async function globalSearch(ctx: TenantContext, slug: string, raw: unknown): Promise<SearchGroup[]> {
  const parsed = querySchema.safeParse(raw);
  if (!parsed.success) return [];
  const q = parsed.data;

  const [orders, products, customers] = await Promise.all([
    can(ctx, "orders.view") ? repo.orders(ctx.businessId, ctx.branchIds, q) : [],
    can(ctx, "products.view") ? repo.products(ctx.businessId, q) : [],
    can(ctx, "customers.view") ? repo.customers(ctx.businessId, q) : [],
  ]);

  const groups: SearchGroup[] = [
    { label: "Orders", hits: orders.map((o) => ({ id: o.id, title: o.receiptNumber, subtitle: o.status.replace("_", " ").toLowerCase(), href: `/${slug}/orders?q=${encodeURIComponent(o.receiptNumber)}` })) },
    { label: "Products", hits: products.map((p) => ({ id: p.id, title: p.product.name + (p.name && p.name !== "Default" ? ` \u2014 ${p.name}` : ""), subtitle: p.sku, href: `/${slug}/inventory?q=${encodeURIComponent(p.sku)}` })) },
    { label: "Customers", hits: customers.map((c) => ({ id: c.id, title: c.name, subtitle: [c.phone, c.city].filter(Boolean).join(" \u00b7 ") || null, href: `/${slug}/customers?q=${encodeURIComponent(c.name)}` })) },
  ];
  return groups.filter((g) => g.hits.length > 0);
}
