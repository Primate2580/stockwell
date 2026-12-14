import { notFound, redirect } from "next/navigation";
import { Hammer } from "lucide-react";
import { Topbar, TopbarTitle } from "@/components/layout/topbar";
import { EmptyState } from "@/components/ui/empty-state";
import { getTenant } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { allNavItems, defaultSegment } from "@/server/auth/nav-access";

/**
 * Stand-in for menu destinations whose screens are built in later phases. Real pages added later
 * (e.g. /overview) are static routes and take precedence over this dynamic one. The permission
 * check here is real: a member without access never reaches the page.
 */
export default async function Page({ params }: { params: Promise<{ businessSlug: string; section: string }> }) {
  const { businessSlug, section } = await params;
  const item = allNavItems.find((i) => i.segment === section);
  if (!item) notFound();
  const { ctx } = await getTenant(businessSlug);
  if (item.permission && !can(ctx, item.permission)) {
    const fallback = defaultSegment(ctx);
    if (fallback === section) notFound();
    redirect(`/${businessSlug}/${fallback}`);
  }
  return (
    <>
      <Topbar left={<TopbarTitle>{item.label}</TopbarTitle>} />
      <main className="p-6">
        <EmptyState icon={<Hammer />} title={`${item.label} is not built yet`} description="This screen is part of a later build phase. Navigation, permissions and your session are already live." className="py-24" />
      </main>
    </>
  );
}
