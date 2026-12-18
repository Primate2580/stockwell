"use client";
import { useRouter } from "next/navigation";
import { ActionForm, LabeledSelect } from "@/components/action-form";
import { checkoutAction, simulatePaymentAction } from "@/app/(app)/[businessSlug]/billing-actions";
import type { Plan } from "@/config/plans";
import { formatMoney, toMinor } from "@/lib/money";

export function ChoosePlan({ slug, plan }: { slug: string; plan: Plan }) {
  return (
    <ActionForm action={(v) => checkoutAction(slug, { plan: plan.tier, interval: v.interval })} submit="Pay" className="mt-4"
      onDone={(r) => { if (r.ok) window.location.assign(r.url); }}>
      <LabeledSelect label="Pay for" name="interval" options={[
        { value: "MONTHLY", label: `1 month, ${formatMoney(toMinor(plan.monthly))}` },
        { value: "YEARLY", label: `1 year, ${formatMoney(toMinor(plan.yearly))}` },
      ]} />
    </ActionForm>
  );
}

export function SimulatePay({ slug, reference }: { slug: string; reference: string }) {
  const router = useRouter();
  return <ActionForm action={() => simulatePaymentAction(slug, reference)} submit="Simulate a successful payment" onDone={() => router.push(`/${slug}/billing?paid=1`)} />;
}
