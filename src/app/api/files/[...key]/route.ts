import { NextResponse, type NextRequest } from "next/server";
import { getStorageProvider } from "@/server/adapters";
import { getSessionUser } from "@/server/auth/context";
import { membershipRepository } from "@/server/repositories/auth";

export const dynamic = "force-dynamic";

const SAFE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

/**
 * Serves files saved by the local storage adapter. The first path segment is the business id, and
 * only active members of that business may read it. Only raster images are served, never HTML or SVG.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ key: string[] }> }) {
  const { key } = await params;
  const user = await getSessionUser();
  if (!user || !user.emailVerifiedAt) return new NextResponse("Not found", { status: 404 });

  const businessId = key[0];
  const memberships = await membershipRepository.listActiveForUser(user.id);
  if (!businessId || !memberships.some((m) => m.business.id === businessId)) return new NextResponse("Not found", { status: 404 });

  const file = await getStorageProvider().get(key.join("/"));
  if (!file || !SAFE_TYPES.has(file.contentType)) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(Buffer.from(file.data), {
    headers: { "Content-Type": file.contentType, "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" },
  });
}
