"use client";
import * as React from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { cn } from "@/lib/utils";
import { formatMoney, toMinor } from "@/lib/money";
import { pricing } from "@/content/marketing";
import { Section, SectionHeading } from "./section";

type Billing = "monthly" | "annual";

export function Pricing() {
  const [billing, setBilling] = React.useState<Billing>("monthly");
  const factor = billing === "annual" ? (100 - pricing.annualDiscount) / 100 : 1;
  return (
    <Section id="pricing">
      <div className="flex items-start justify-between gap-8">
        <SectionHeading title={pricing.title} description={pricing.description} />
        <SegmentedControl<Billing>
          label="Billing period" value={billing} onChange={setBilling}
          options={[{ value: "monthly", label: "Monthly" }, { value: "annual", label: `Annual (Save ${pricing.annualDiscount}%)` }]}
          className="mt-3 bg-white p-1" itemClassName="px-3 text-[11.5px]"
        />
      </div>
      <div className="mt-8 grid grid-cols-3 gap-6">
        {pricing.plans.map((plan) => (
          <article key={plan.id} className={cn("flex flex-col rounded-2xl p-[25px]", plan.popular ? "border-2 border-brand bg-white" : "border bg-surface")}>
            <div className="flex items-center justify-between">
              <h3 className="text-[19.5px] font-medium leading-6">{plan.name}</h3>
              {plan.popular ? <Badge tone="mint" size="sm" className="px-2.5 py-0.5 text-[11px]">Most popular</Badge> : null}
            </div>
            <p className="mt-1 text-[11.5px] leading-[17px] text-muted-foreground">{plan.description}</p>
            <p className="mt-[17px] flex items-baseline gap-2 border-b pb-4 leading-none">
              {plan.monthly === null ? (
                <span className="font-display text-[32px] font-medium leading-none tracking-tight">Custom</span>
              ) : (
                <>
                  <span className="tabular font-display text-[32px] font-medium leading-none tracking-tight">{formatMoney(Math.round(toMinor(plan.monthly) * factor))}</span>
                  <span className="text-[11px] leading-none text-muted-foreground">/ month{billing === "annual" ? ", billed yearly" : ""}</span>
                </>
              )}
            </p>
            <ul className="flex-1 space-y-2.5 pb-7 pt-[9px]">
              {plan.features.map((f) => (
                <li key={f} className="flex items-center gap-2.5 text-[13px]"><Check className="h-3.5 w-3.5 shrink-0 text-brand" strokeWidth={2.6} aria-hidden /> {f}</li>
              ))}
            </ul>
            <Button asChild size="lg" variant={plan.popular ? "primary" : "outline"} className="h-[42px] w-full"><Link href={plan.cta.href}>{plan.cta.label}</Link></Button>
          </article>
        ))}
      </div>
    </Section>
  );
}
