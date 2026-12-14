import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2, Circle } from "lucide-react";
import { SetupSidebar } from "@/components/setup/setup-sidebar";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Topbar, TopbarTitle } from "@/components/layout/topbar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { resolveBrand } from "@/config/brand";
import { getTenant } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { defaultSegment, visibleNavItems } from "@/server/auth/nav-access";
import { getOnboardingChecklist } from "@/server/services/onboarding";
import { cn } from "@/lib/utils";

export const metadata = { title: "Workspace setup" };

export default async function Page({ params }: { params: Promise<{ businessSlug: string }> }) {
  const { businessSlug } = await params;
  const { ctx, business } = await getTenant(businessSlug);
  if (!can(ctx, "settings.manage")) redirect(`/${businessSlug}/${defaultSegment(ctx)}`);

  const checklist = await getOnboardingChecklist(ctx, business.currency);
  const sidebarKeys = ["overview", "payments", "inventory"];
  const sidebarItems = visibleNavItems(ctx).filter((i) => sidebarKeys.includes(i.key));

  return (
    <TooltipProvider delayDuration={150}>
      <div className="flex min-h-screen min-w-[1100px] bg-background">
        <SetupSidebar
          basePath={`/${business.slug}`} brandName={resolveBrand(business).name} businessName={business.name}
          countryCode={business.country} items={sidebarItems} footerAction={<SignOutButton variant="icon" />}
        />
        <div className="min-w-0 flex-1">
          <Topbar
            left={<TopbarTitle>Workspace setup</TopbarTitle>}
            right={<Link href={`/${business.slug}`} className="text-xs font-medium text-muted-foreground hover:text-foreground">Go to dashboard</Link>}
          />
          <main className="mx-auto w-full max-w-[812px] space-y-6 px-6 pt-8">
            <section className="rounded-2xl border bg-white px-6 py-5 shadow-card">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h1 className="text-[22px] font-medium leading-tight">Guided onboarding checklist</h1>
                  <p className="mt-1.5 text-[13px] text-muted-foreground">Complete these remaining steps to finish setting up your workspace.</p>
                </div>
                <Badge tone="mint" className="mt-1 px-4 py-1.5 text-[13px] font-medium">{checklist.completed} of {checklist.items.length} complete</Badge>
              </div>
              <Progress value={(checklist.completed / checklist.items.length) * 100} className="mt-5" label="Onboarding progress" />
            </section>

            <ul className="overflow-hidden rounded-2xl border bg-white shadow-card">
              {checklist.items.map((item, i) => (
                <li key={item.key} className={cn("flex min-h-[77px] items-center gap-3.5 px-6 py-4", i > 0 && "border-t")}>
                  {item.done ? <CheckCircle2 className="h-[18px] w-[18px] shrink-0 text-brand" aria-label="Done" /> : <Circle className="h-[18px] w-[18px] shrink-0 text-subtle" aria-label="Not done" />}
                  <div className="min-w-0 flex-1">
                    <p className={cn("text-sm font-semibold leading-5", item.done && "line-through")}>{item.title}</p>
                    <p className="text-xs text-muted-foreground">{item.detail}</p>
                  </div>
                  {item.done ? (
                    <Badge tone="mint" className="px-3 py-1 text-[11px]">Done</Badge>
                  ) : item.href && can(ctx, "products.view") ? (
                    <Button asChild size="md" variant={item.primary ? "primary" : "outline"}><Link href={`/${business.slug}/${item.href}`}>{item.action}</Link></Button>
                  ) : (
                    // Built in a later phase: shown disabled and labelled instead of a button that does nothing.
                    <Button size="md" variant={item.primary ? "primary" : "outline"} disabled title="Coming soon">{item.action}</Button>
                  )}
                </li>
              ))}
            </ul>
          </main>
        </div>
      </div>
    </TooltipProvider>
  );
}
