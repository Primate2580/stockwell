import { NextResponse, type NextRequest } from "next/server";
import { getTenant } from "@/server/auth/context";
import { AccessError } from "@/server/auth/permissions";
import { exportReportCsv } from "@/server/services/reports";
import { parseReportQuery } from "@/server/validation/admin";

export const dynamic = "force-dynamic";

/** GET /api/reports/export?business=slug&range=30  Downloads the daily sales summary as CSV. */
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const { ctx, business } = await getTenant(params.get("business") ?? "");
  try {
    const csv = await exportReportCsv(ctx, business, parseReportQuery(Object.fromEntries(params.entries())));
    return new NextResponse("\uFEFF" + csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="sales-report-${new Date().toISOString().slice(0, 10)}.csv"`, "Cache-Control": "private, no-store" } });
  } catch (e) {
    if (e instanceof AccessError) return new NextResponse("Forbidden", { status: 403 });
    console.error("report export failed", e);
    return new NextResponse("Export failed", { status: 500 });
  }
}
