import { NextResponse, type NextRequest } from "next/server";
import { getTenant } from "@/server/auth/context";
import { AccessError } from "@/server/auth/permissions";
import { parseInventoryQuery } from "@/lib/inventory";
import { exportCatalogCsv } from "@/server/services/inventory";

export const dynamic = "force-dynamic";

/** GET /api/inventory/export?business=slug&q=...  Downloads the filtered catalog as CSV (opens in Excel). */
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const slug = params.get("business") ?? "";
  const { ctx } = await getTenant(slug); // redirects to sign-in or returns 404 for non-members
  const query = parseInventoryQuery(Object.fromEntries(params.entries()));
  try {
    const csv = await exportCatalogCsv(ctx, query);
    const stamp = new Date().toISOString().slice(0, 10);
    return new NextResponse("\uFEFF" + csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="inventory-${stamp}.csv"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (e) {
    if (e instanceof AccessError) return new NextResponse("Forbidden", { status: 403 });
    console.error("inventory export failed", e);
    return new NextResponse("Export failed", { status: 500 });
  }
}
