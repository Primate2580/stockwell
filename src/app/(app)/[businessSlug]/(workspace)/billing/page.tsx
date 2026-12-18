import { redirect } from "next/navigation";
import { ChoosePlan } from "@/components/billing";
import { Topbar, TopbarTitle } from "@/components/layout/topbar";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PLANS, planFor } from "@/config/plans";
import { formatMoney, toMinor } from "@/lib/money";
import { getTenantAnyState } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { getBillingPage } from "@/server/services/billing";

export const metadata = { title: "Plan & Billing" };
export const dynamic = "force-dynamic";

export default async function Page({ params, searchParams }: { params: Promise<{ businessSlug: string }>; searchParams: Promise<{ paid?: string }> }) {
  const { businessSlug } = await params;
  const { paid } = await searchParams;
  const { ctx, business, access } = await getTenantAnyState(businessSlug);
  if (!can(ctx, "billing.manage")) redirect(`/${businessSlug}`);
  const { subscription, payments, outlets, provider } = await getBillingPage(ctx);
  const date = new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: business.timezone });

  return (
    <>
      <Topbar left={<TopbarTitle>Plan &amp; Billing</TopbarTitle>} />
      <main className="mx-auto max-w-5xl space-y-6 p-6">
        {paid ? <p role="status" className="rounded-lg border bg-surface px-4 py-3 text-[13px]">{paid === "1" ? "Payment confirmed. Your plan is active." : "We have not received a confirmed payment yet. If you were charged, contact customer service."}</p> : null}
        <Card className="p-5">
          <p className="text-sm font-semibold">
            {access.reason === "suspended" ? "This account is suspended. Contact customer service." : access.locked ? "Your subscription has ended. Pay below to carry on." : subscription?.status === "TRIAL" ? `Free trial: ${Math.max(0, access.daysLeft)} days left` : `${planFor(subscription!.plan).name} plan`}
          </p>
          <p className="mt-1 text-[13px] text-muted-foreground">{subscription ? `Ends ${date.format(subscription.currentPeriodEnd)}. ` : ""}{outlets} active {outlets === 1 ? "outlet" : "outlets"}.</p>
        </Card>
        {provider === "simulated" ? <p className="text-xs text-muted-foreground">Paystack is not configured, so payments here are simulated and no money moves.</p> : null}
        <div className="grid grid-cols-3 gap-4">
          {PLANS.map((plan) => (
            <Card key={plan.tier} className="p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-medium">{plan.name}</h2>
                {subscription?.status === "ACTIVE" && subscription.plan === plan.tier ? <Badge tone="mint" size="sm">Current</Badge> : null}
              </div>
              <p className="text-sm font-semibold">{plan.outlets}</p>
              <p className="mt-1 text-[13px] text-muted-foreground">{plan.description}</p>
              <ChoosePlan slug={business.slug} plan={plan} />
            </Card>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">Payments are one-off: nothing is charged automatically. Switching to a different plan starts a new period today.</p>
        {payments.length ? (
          <Card className="divide-y">
            {payments.map((p) => (
              <div key={p.id} className="flex justify-between px-5 py-3 text-[13px]">
                <span>{planFor(p.plan).name}, {p.interval === "YEARLY" ? "1 year" : "1 month"}{p.isSimulated ? " (simulated)" : ""}</span>
                <span className="tabular text-muted-foreground">{formatMoney(toMinor(p.amount.toString()))} on {date.format(p.paidAt!)}</span>
              </div>
            ))}
          </Card>
        ) : null}
      </main>
    </>
  );
}
