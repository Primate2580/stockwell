"use server";
import { getTenant } from "@/server/auth/context";
import { globalSearch } from "@/server/services/search";

/** Server action behind the top search box. Re-checks the session and membership on every call. */
export async function searchAction(slug: string, query: string) {
  const { ctx } = await getTenant(slug);
  return globalSearch(ctx, slug, query);
}
