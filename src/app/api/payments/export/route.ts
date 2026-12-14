import { NextResponse, type NextRequest } from "next/server";
import { getTenant } from "@/server/auth/context";
import { AccessError } from "@/server/auth/permissions";
import { exportPaymentsCsv } from "@/server/services/payments";
import { parsePaymentQuery } from "@/server/validation/admin";

export const dynamic = "force-dynamic";

/** GET /api/payments/export?business=slug&status=...  Downloads the filtered payments as CSV. */
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const { ctx } = await getTenant(params.get("business") ?? "");
  try {
    const csv = await exportPaymentsCsv(ctx, parsePaymentQuery(Object.fromEntries(params.entries())));
    return new NextResponse("\uFEFF" + csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="payments-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "private, no-store" } });
  } catch (e) {
    if (e instanceof AccessError) return new NextResponse("Forbidden", { status: 403 });
    console.error("payments export failed", e);
    return new NextResponse("Export failed", { status: 500 });
  }
}
