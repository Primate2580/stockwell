"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Controller, useFieldArray } from "react-hook-form";
import { ArrowLeft, ArrowRight, Plus } from "lucide-react";
import { roleLabels } from "@/config/roles";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useZodForm } from "@/lib/use-zod-form";
import { useOnboardingReady, useOnboardingStore } from "@/stores/onboarding-store";
import { branchStepSchema, inviteRoles, type InviteRow } from "@/server/validation/onboarding";
import { StepCard, StepFooter, StepSkeleton } from "./step-card";

const MAX_ROWS = 10;
const defaultInvites: InviteRow[] = [{ email: "", role: "MANAGER" }, { email: "", role: "FINANCE" }];

export function BranchStep({ userId }: { userId: string }) {
  const ready = useOnboardingReady(userId);
  const hasProfile = useOnboardingStore((s) => s.profile !== null);
  const router = useRouter();
  React.useEffect(() => { if (ready && !hasProfile) router.replace("/onboarding/business"); }, [ready, hasProfile, router]);
  return ready && hasProfile ? <BranchForm /> : <StepSkeleton />;
}

function BranchForm() {
  const router = useRouter();
  const savedBranch = useOnboardingStore((s) => s.branch);
  const savedInvites = useOnboardingStore((s) => s.invites);
  const setBranchStep = useOnboardingStore((s) => s.setBranchStep);
  const { register, control, handleSubmit, trigger, getValues, formState: { errors } } = useZodForm(branchStepSchema, {
    defaultValues: { branch: savedBranch ?? { name: "", cityState: "" }, invites: savedInvites && savedInvites.length > 0 ? savedInvites : defaultInvites },
  });
  const { fields, append } = useFieldArray({ control, name: "invites" });

  const onSubmit = handleSubmit((values) => {
    setBranchStep(values.branch, values.invites);
    router.push("/onboarding/inventory");
  });

  const skipInvites = async () => {
    if (!(await trigger("branch"))) return;
    setBranchStep(getValues("branch"), []);
    router.push("/onboarding/inventory");
  };

  const back = () => {
    const values = getValues();
    // Keep what was typed so Back does not lose work (invalid entries are re-checked on Continue).
    useOnboardingStore.setState({ branch: values.branch, invites: values.invites });
    router.push("/onboarding/business");
  };

  return (
    <StepCard title="Set up your first branch & invite staff" description="Configure your primary store or warehouse location and assign roles to your team.">
      <form onSubmit={onSubmit} noValidate>
        <div className="rounded-xl border bg-surface p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Primary branch / store</h2>
            <Badge tone="mint">Headquarters</Badge>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Branch name" htmlFor="branchName" error={errors.branch?.name?.message}>
              <Input id="branchName" aria-invalid={!!errors.branch?.name} className="h-[38px]" {...register("branch.name")} />
            </Field>
            <Field label="City & state" htmlFor="cityState" error={errors.branch?.cityState?.message}>
              <Input id="cityState" placeholder="Victoria Island, Lagos" aria-invalid={!!errors.branch?.cityState} className="h-[38px]" {...register("branch.cityState")} />
            </Field>
          </div>
        </div>

        <div className="mt-6">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-sm font-semibold">Invite team members</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">Invitations are saved with each person&rsquo;s role. Leave a row blank to skip it.</p>
            </div>
            <Button type="button" variant="outline" size="md" disabled={fields.length >= MAX_ROWS} onClick={() => append({ email: "", role: "CASHIER" })}>
              <Plus aria-hidden />Add row
            </Button>
          </div>
          <div className="mt-3 space-y-3">
            {fields.map((field, i) => (
              <div key={field.id} className="grid grid-cols-[1fr_236px] gap-3">
                <Field error={errors.invites?.[i]?.email?.message}>
                  <Input type="email" autoComplete="off" placeholder="teammate@yourcompany.com" aria-label={`Team member ${i + 1} email`} aria-invalid={!!errors.invites?.[i]?.email} className="h-[38px]" {...register(`invites.${i}.email` as const)} />
                </Field>
                <Controller control={control} name={`invites.${i}.role` as const} render={({ field: roleField }) => (
                  <Select value={roleField.value} onValueChange={roleField.onChange}>
                    <SelectTrigger className="h-[38px]" aria-label={`Team member ${i + 1} role`}><SelectValue /></SelectTrigger>
                    <SelectContent>{inviteRoles.map((r) => <SelectItem key={r} value={r}>{roleLabels[r]}</SelectItem>)}</SelectContent>
                  </Select>
                )} />
              </div>
            ))}
          </div>
          {typeof errors.invites?.message === "string" ? <p role="alert" className="mt-2 text-xs text-danger-fg">{errors.invites.message}</p> : null}
        </div>

        <StepFooter>
          <Button type="button" variant="ghost" size="lg" onClick={back}><ArrowLeft aria-hidden />Back</Button>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="lg" onClick={skipInvites}>Skip</Button>
            <Button type="submit" size="lg">Continue<ArrowRight aria-hidden /></Button>
          </div>
        </StepFooter>
      </form>
    </StepCard>
  );
}
