"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Controller } from "react-hook-form";
import { ArrowRight, Briefcase, Store, Printer, Truck, Utensils, type LucideIcon } from "lucide-react";
import type { BusinessType } from "@/generated/prisma/enums";
import { businessTypeInfo } from "@/config/business-types";
import { DEFAULT_COUNTRY, DEFAULT_CURRENCY, countries, countryByCode, currencies } from "@/config/locale";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useZodForm } from "@/lib/use-zod-form";
import { cn } from "@/lib/utils";
import { useOnboardingReady, useOnboardingStore } from "@/stores/onboarding-store";
import { businessProfileSchema, businessTypes } from "@/server/validation/onboarding";
import { StepCard, StepFooter, StepSkeleton } from "./step-card";

const icons: Partial<Record<BusinessType, LucideIcon>> = { RETAIL: Store, FOOD_HOSPITALITY: Utensils, WHOLESALE: Truck, SERVICES: Briefcase, PRINTING_PRESS: Printer };

export function BusinessStep({ userId }: { userId: string }) {
  const ready = useOnboardingReady(userId);
  return ready ? <BusinessForm /> : <StepSkeleton />;
}

function BusinessForm() {
  const router = useRouter();
  const saved = useOnboardingStore((s) => s.profile);
  const setProfile = useOnboardingStore((s) => s.setProfile);
  const { register, control, handleSubmit, setValue, formState: { errors } } = useZodForm(businessProfileSchema, {
    defaultValues: saved ?? { name: "", registrationNumber: "", businessType: "RETAIL", country: DEFAULT_COUNTRY, currency: DEFAULT_CURRENCY },
  });

  const onSubmit = handleSubmit((values) => {
    setProfile(values);
    router.push("/onboarding/branch");
  });

  return (
    <StepCard title="Register your business profile" description="Tell us about your company so we can configure your ledger, tax settings, and default currency.">
      <form onSubmit={onSubmit} noValidate>
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Registered business name" htmlFor="name" error={errors.name?.message}>
              <Input id="name" autoComplete="organization" aria-invalid={!!errors.name} className="h-[38px]" {...register("name")} />
            </Field>
            <Field label="Registration number (CAC / RC)" htmlFor="registrationNumber" error={errors.registrationNumber?.message}>
              <Input id="registrationNumber" placeholder="RC-1849201" aria-invalid={!!errors.registrationNumber} className="h-[38px] font-mono text-[12.5px]" {...register("registrationNumber")} />
            </Field>
          </div>

          <Controller control={control} name="businessType" render={({ field }) => (
            <Field label="Business type" error={errors.businessType?.message}>
              <div role="radiogroup" aria-label="Business type" className="grid grid-cols-2 gap-4">
                {businessTypes.map((type) => {
                  const Icon = icons[type] ?? Store;
                  const selected = field.value === type;
                  return (
                    <button
                      key={type} type="button" role="radio" aria-checked={selected} onClick={() => field.onChange(type)}
                      className={cn(
                        "flex h-[68px] items-start gap-3 rounded-lg border px-4 py-3.5 text-left transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                        selected ? "border-brand bg-brand-50 ring-1 ring-brand" : "border-input bg-white hover:bg-surface",
                      )}
                    >
                      <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", selected ? "text-brand" : "text-muted-foreground")} aria-hidden />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold leading-5">{businessTypeInfo[type].label}</span>
                        <span className="block truncate text-xs text-muted-foreground">{businessTypeInfo[type].description}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </Field>
          )} />

          <div className="grid grid-cols-2 gap-4">
            <Controller control={control} name="country" render={({ field }) => (
              <Field label="Operating country" error={errors.country?.message}>
                <Select
                  value={field.value}
                  onValueChange={(code) => {
                    field.onChange(code);
                    const currency = countryByCode(code)?.currency;
                    if (currency) setValue("currency", currency, { shouldValidate: true });
                  }}
                >
                  <SelectTrigger className="h-[38px]" aria-label="Operating country"><SelectValue /></SelectTrigger>
                  <SelectContent>{countries.map((c) => <SelectItem key={c.code} value={c.code}>{c.name}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
            )} />
            <Controller control={control} name="currency" render={({ field }) => (
              <Field label="Primary currency (default NGN ₦)" error={errors.currency?.message}>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger className="h-[38px]" aria-label="Primary currency"><SelectValue /></SelectTrigger>
                  <SelectContent>{currencies.map((c) => <SelectItem key={c.code} value={c.code}>{c.label}</SelectItem>)}</SelectContent>
                </Select>
              </Field>
            )} />
          </div>
        </div>

        <StepFooter>
          <span className="text-xs text-muted-foreground">You can change these settings later.</span>
          <Button type="submit" size="lg">Continue<ArrowRight aria-hidden /></Button>
        </StepFooter>
      </form>
    </StepCard>
  );
}
