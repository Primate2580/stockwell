import { redirect } from "next/navigation";
import { DashboardTopbar } from "@/components/dashboard/dashboard-topbar";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { getTenant } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { defaultSegment } from "@/server/auth/nav-access";
import { getDashboard } from "@/server/services/dashboard";

export const metadata = { title: "Overview" };
export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ businessSlug: string }>; searchParams: Promise<{ branch?: string }> }) {
  const { businessSlug } = await params;
  const { branch } = await searchParams;
  const { ctx, business } = await getTenant(businessSlug);
  if (business.businessType === "PRINTING_PRESS") redirect(`/${businessSlug}/paper`);
  if (!can(ctx, "dashboard.view")) redirect(`/${businessSlug}/${defaultSegment(ctx)}`);

  const data = await getDashboard(ctx, { currency: business.currency, timezone: business.timezone }, branch ?? null);
  return (
    <>
      <DashboardTopbar slug={business.slug} branches={data.branches} selectedBranch={data.selectedBranch} canSell={can(ctx, "pos.sell")} />
      <DashboardView data={data} slug={business.slug} />
    </>
  );
}
