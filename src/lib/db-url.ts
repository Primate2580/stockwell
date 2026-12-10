/**
 * Connection-string helpers. The same Neon URL is read by two different clients that
 * disagree on a few details, so each one gets a tailored copy. The .env file keeps the
 * standard Neon form (sslmode=require) and nothing needs hand-editing.
 */

function parse(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

/** node-postgres: spell out verify-full (what "require" already means there) to avoid its security warning. */
export function forPg(url: string): string {
  const u = parse(url);
  if (!u) return url;
  const mode = u.searchParams.get("sslmode");
  if (mode && ["require", "prefer", "verify-ca"].includes(mode)) u.searchParams.set("sslmode", "verify-full");
  return u.toString();
}

/**
 * Prisma's migration engine: it understands sslmode=require but not verify-*, and its default
 * 5 second connect timeout is shorter than a Neon cold start, which shows up as "P1001: Can't reach database server".
 */
export function forPrisma(url: string): string {
  const u = parse(url);
  if (!u) return url;
  const mode = u.searchParams.get("sslmode");
  if (mode && ["verify-full", "verify-ca"].includes(mode)) u.searchParams.set("sslmode", "require");
  if (!u.searchParams.has("connect_timeout")) u.searchParams.set("connect_timeout", "30");
  return u.toString();
}
