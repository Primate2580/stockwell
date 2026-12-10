/**
 * White-label brand configuration.
 *
 * Stockwell is built so one codebase can serve many organisations/marketplaces:
 * swap the names and products and the product re-skins itself. Anything that shows a
 * product name, support address or tagline reads from here (or from the business's own
 * brandName / logoUrl once signed in) — never from string literals inside components.
 */
export type Brand = {
  name: string;
  legalName: string;
  tagline: string;
  supportEmail: string;
  domain: string;
};

export const defaultBrand: Brand = {
  name: "Stockwell",
  legalName: "Stockwell Technologies Ltd",
  tagline: "Run your business. We'll handle the details.",
  // Placeholder contact details — replace with real ones before launch.
  supportEmail: "support@stockwell.africa",
  domain: "stockwell.africa",
};

export function resolveBrand(business?: { brandName?: string | null } | null): Brand {
  if (!business?.brandName) return defaultBrand;
  return { ...defaultBrand, name: business.brandName };
}
