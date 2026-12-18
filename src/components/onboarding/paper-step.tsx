"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { useFieldArray } from "react-hook-form";
import { ArrowLeft, Check, Plus } from "lucide-react";
import { completeOnboardingAction } from "@/app/onboarding/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useZodForm } from "@/lib/use-zod-form";
import { useOnboardingStore } from "@/stores/onboarding-store";
import { paperStepSchema } from "@/server/validation/onboarding";
import { StepCard, StepFooter } from "./step-card";

const defaults = ["30", "40", "50", "90"].map((gsm) => ({ gsm, size: "A4", reams: "", lowAt: "10" }));
const columns = [["gsm", "Weight (gsm)"], ["size", "Sheet size"], ["reams", "Reams counted"], ["lowAt", "Warn me at"]] as const;

/** Step 3 for a printing press: the opening paper count. */
export function PaperStep() {
  const router = useRouter();
  const [formError, setFormError] = React.useState<string | null>(null);
  const [finishing, setFinishing] = React.useState(false);
  const { register, control, handleSubmit, formState: { errors, isSubmitting } } = useZodForm(paperStepSchema, { defaultValues: { papers: defaults } });
  const { fields, append } = useFieldArray({ control, name: "papers" });

  const onSubmit = handleSubmit(async ({ papers }) => {
    setFormError(null);
    const { profile, branch, invites } = useOnboardingStore.getState();
    if (!profile || !branch) return router.replace("/onboarding/business");
    // Rows left without a count are not tracked yet.
    const result = await completeOnboardingAction({ profile, branch, invites: invites ?? [], products: [], papers: papers.filter((p) => p.reams !== "") });
    if (!result.ok) return setFormError(result.message ?? "Something went wrong. Please try again.");
    setFinishing(true);
    useOnboardingStore.getState().clear();
    window.location.replace(`/${result.slug}/get-started`); // full load: a client redirect would lose the race with the wizard guard
  });

  return (
    <StepCard title="Count your paper stock" description="Enter the reams on hand for each weight. Rows with no count are skipped; you can add more later.">
      <form onSubmit={onSubmit} noValidate>
        <table className="w-full text-[13px]">
          <thead className="text-left text-xs text-muted-foreground"><tr>{columns.map(([key, label]) => <th key={key} scope="col" className="px-1.5 py-2 font-normal">{label}</th>)}</tr></thead>
          <tbody>
            {fields.map((field, i) => (
              <tr key={field.id} className="align-top">
                {columns.map(([key, label]) => (
                  <td key={key} className="px-1.5 py-1">
                    <Input aria-label={`${label}, row ${i + 1}`} inputMode={key === "size" ? "text" : "numeric"} aria-invalid={!!errors.papers?.[i]?.[key]} {...register(`papers.${i}.${key}` as const)} />
                    {errors.papers?.[i]?.[key] ? <p role="alert" className="text-[11px] text-danger-fg">{errors.papers[i]![key]!.message}</p> : null}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <Button type="button" variant="ghost" size="sm" onClick={() => append({ gsm: "", size: "A4", reams: "", lowAt: "10" })}><Plus aria-hidden />Add row</Button>
        {formError ? <p role="alert" className="mt-2 text-xs text-danger-fg">{formError}</p> : null}
        <StepFooter>
          <Button type="button" variant="ghost" size="lg" onClick={() => router.push("/onboarding/branch")}><ArrowLeft aria-hidden />Back</Button>
          <Button type="submit" size="lg" loading={isSubmitting || finishing}>Finish setup<Check aria-hidden /></Button>
        </StepFooter>
      </form>
    </StepCard>
  );
}
