import "server-only";
import { notFound } from "next/navigation";
import { requireVerifiedUser } from "./context";

/** Gate for /admin and its actions. 404 for everyone else, so the area is not advertised. */
export async function requirePlatform(level: "staff" | "admin" = "staff") {
  const user = await requireVerifiedUser();
  if (!user.platformRole || (level === "admin" && user.platformRole !== "ADMIN")) notFound();
  return { ...user, platformRole: user.platformRole };
}
