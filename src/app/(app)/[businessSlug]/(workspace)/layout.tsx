import { AppShell } from "@/components/layout/app-shell";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { resolveBrand } from "@/config/brand";
import { roleLabels } from "@/config/roles";
import { redirect } from "next/navigation";
import { getTenantAnyState } from "@/server/auth/context";
import { visibleNavItems } from "@/server/auth/nav-access";
import { getNavBadges } from "@/server/services/nav-badges";

/** Authenticated workspace: permission-filtered sidebar with real badge counts. */
export default async function WorkspaceLayout({ children, params }: { children: React.ReactNode; params: Promise<{ businessSlug: string }> }) {
  const { businessSlug } = await params;
  const { ctx, business, role } = await getTenantAnyState(businessSlug);
  // Front desk / cashiers work in the till only: no page in this shell is theirs.
  if (role === "CASHIER" && business.businessType !== "PRINTING_PRESS") redirect(`/${businessSlug}/pos`);
  const [badges] = await Promise.all([getNavBadges(ctx)]);
  return (
    <AppShell
      basePath={`/${business.slug}`}
      brandName={resolveBrand(business).name}
      business={{ name: business.name, subtitle: roleLabels[role] }}
      badges={badges}
      visibleKeys={visibleNavItems(ctx, business.businessType).map((i) => i.key)}
      footerAction={<SignOutButton variant="icon" />}
    >
      {children}
    </AppShell>
  );
}
