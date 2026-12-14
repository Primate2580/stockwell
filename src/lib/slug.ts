/** "Kora Apparel Ltd." -> "kora-apparel-ltd". Always returns a non-empty, URL-safe slug. */
export function slugify(input: string, fallback = "business"): string {
  const slug = input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
  return slug || fallback;
}

/** Branch codes are short and uppercase: "Lagos Main Showroom" -> "LMS". */
export function branchCode(name: string, fallback = "HQ"): string {
  const words = name.normalize("NFKD").replace(/[^A-Za-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
  const code = words.length > 1 ? words.slice(0, 4).map((w) => w[0]).join("") : (words[0] ?? "").slice(0, 3);
  return code.toUpperCase() || fallback;
}

/**
 * Business slugs live at the top level (/kora-apparel-ltd/...), so they must never collide with a
 * real route. Static routes already win in Next.js, but a business using one of these would be
 * unreachable, so the names are reserved.
 */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  "login", "sign-up", "signup", "forgot-password", "reset-password", "verify-email", "onboarding",
  "dev", "api", "privacy", "terms", "security", "contact", "pricing", "about", "help", "admin",
  "app", "static", "public", "assets", "favicon.ico", "robots.txt", "sitemap.xml", "_next",
]);
