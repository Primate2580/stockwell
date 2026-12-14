"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Controller } from "react-hook-form";
import { businessTypeInfo } from "@/config/business-types";
import { countries, currencies } from "@/config/locale";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { FormMessage } from "@/components/auth/auth-card";
import { PasswordInput } from "@/components/auth/password-input";
import { applyFieldErrors } from "@/lib/form-errors";
import { useZodForm } from "@/lib/use-zod-form";
import { businessSettingsSchema, changePasswordSchema, profileSchema, taxSettingsSchema } from "@/server/validation/admin";
import { businessTypes } from "@/server/validation/onboarding";
import { changePasswordAction, saveBusinessSettingsAction, saveProfileAction, saveTaxSettingsAction } from "@/app/(app)/[businessSlug]/admin-actions";

/** A white card with a title, used for each settings section. */
export function SettingsSection({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border bg-white p-6 shadow-card">
      <h2 className="font-display text-[17px] font-medium">{title}</h2>
      <p className="mb-5 mt-1 text-[13px] text-muted-foreground">{description}</p>
      {children}
    </section>
  );
}

function useSaved() {
  const router = useRouter();
  const [saved, setSaved] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  React.useEffect(() => { if (!saved) return; const t = setTimeout(() => setSaved(false), 3500); return () => clearTimeout(t); }, [saved]);
  return { saved, error, setError, done: () => { setSaved(true); router.refresh(); } };
}

const timezones = [...new Set([...countries.map((c) => c.timezone), "UTC"])];

export function BusinessSettingsForm({ slug, initial, currencyLocked }: { slug: string; initial: { name: string; brandName: string | null; registrationNumber: string | null; businessType: string; country: string; currency: string; timezone: string }; currencyLocked: boolean }) {
  const { saved, error, setError, done } = useSaved();
  const { register, control, handleSubmit, setError: setFieldError, formState: { errors, isSubmitting, isDirty } } = useZodForm(businessSettingsSchema, {
    defaultValues: { name: initial.name, brandName: initial.brandName ?? "", registrationNumber: initial.registrationNumber ?? "", businessType: initial.businessType as (typeof businessTypes)[number] | "MARKETPLACE", country: initial.country, currency: initial.currency, timezone: initial.timezone },
  });
  const onSubmit = handleSubmit(async (v) => {
    setError(null);
    const r = await saveBusinessSettingsAction(slug, v);
    if (r.ok) { done(); return; }
    applyFieldErrors(r.fieldErrors, (n, m) => setFieldError(n as never, { message: m }));
    setError(r.message ?? "Could not save.");
  });
  const zones = timezones.includes(initial.timezone) ? timezones : [initial.timezone, ...timezones];
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <Field label="Registered business name" htmlFor="bs-name" error={errors.name?.message}><Input id="bs-name" autoComplete="organization" {...register("name")} /></Field>
        <Field label="Display name (optional)" htmlFor="bs-brand" error={errors.brandName?.message} hint="Shown in the menu, receipts and the POS instead of the registered name."><Input id="bs-brand" autoComplete="off" {...register("brandName")} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Registration number (CAC / RC)" htmlFor="bs-rc" error={errors.registrationNumber?.message}><Input id="bs-rc" className="font-mono text-[12.5px]" {...register("registrationNumber")} /></Field>
        <Controller control={control} name="businessType" render={({ field }) => (
          <Field label="Business type" error={errors.businessType?.message}>
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger aria-label="Business type"><SelectValue /></SelectTrigger>
              <SelectContent>{[...businessTypes, "MARKETPLACE" as const].map((t) => <SelectItem key={t} value={t}>{businessTypeInfo[t].label}</SelectItem>)}</SelectContent>
            </Select>
          </Field>
        )} />
      </div>
      <div className="grid grid-cols-3 gap-4">
        <Controller control={control} name="country" render={({ field }) => (
          <Field label="Country" error={errors.country?.message}>
            <Select value={field.value} onValueChange={field.onChange}><SelectTrigger aria-label="Country"><SelectValue /></SelectTrigger><SelectContent>{countries.map((c) => <SelectItem key={c.code} value={c.code}>{c.name}</SelectItem>)}</SelectContent></Select>
          </Field>
        )} />
        <Controller control={control} name="currency" render={({ field }) => (
          <Field label="Currency" error={errors.currency?.message} hint={currencyLocked ? "Locked after the first sale." : undefined}>
            <Select value={field.value} onValueChange={field.onChange} disabled={currencyLocked}><SelectTrigger aria-label="Currency"><SelectValue /></SelectTrigger><SelectContent>{currencies.map((c) => <SelectItem key={c.code} value={c.code}>{c.label}</SelectItem>)}</SelectContent></Select>
          </Field>
        )} />
        <Controller control={control} name="timezone" render={({ field }) => (
          <Field label="Time zone" error={errors.timezone?.message}>
            <Select value={field.value} onValueChange={field.onChange}><SelectTrigger aria-label="Time zone"><SelectValue /></SelectTrigger><SelectContent>{zones.map((z) => <SelectItem key={z} value={z}>{z}</SelectItem>)}</SelectContent></Select>
          </Field>
        )} />
      </div>
      {error ? <FormMessage>{error}</FormMessage> : null}
      {saved ? <FormMessage tone="success">Business settings saved.</FormMessage> : null}
      <div className="flex justify-end"><Button type="submit" loading={isSubmitting} disabled={!isDirty}>Save business settings</Button></div>
    </form>
  );
}

export function TaxSettingsForm({ slug, initial }: { slug: string; initial: { taxName: string; taxRate: string; taxInclusive: boolean; receiptFooter: string | null } }) {
  const { saved, error, setError, done } = useSaved();
  const { register, control, handleSubmit, setError: setFieldError, formState: { errors, isSubmitting, isDirty } } = useZodForm(taxSettingsSchema, {
    defaultValues: { taxName: initial.taxName, taxRate: initial.taxRate, taxInclusive: initial.taxInclusive, receiptFooter: initial.receiptFooter ?? "" },
  });
  const onSubmit = handleSubmit(async (v) => {
    setError(null);
    const r = await saveTaxSettingsAction(slug, v);
    if (r.ok) { done(); return; }
    applyFieldErrors(r.fieldErrors, (n, m) => setFieldError(n as never, { message: m }));
    setError(r.message ?? "Could not save.");
  });
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <Field label="Tax name" htmlFor="tx-name" error={errors.taxName?.message}><Input id="tx-name" autoComplete="off" {...register("taxName")} /></Field>
        <Field label="Tax rate (%)" htmlFor="tx-rate" error={errors.taxRate?.message}><Input id="tx-rate" inputMode="decimal" {...register("taxRate")} /></Field>
      </div>
      <Controller control={control} name="taxInclusive" render={({ field }) => (
        <div className="flex items-center justify-between rounded-lg border px-3.5 py-3">
          <div><p className="text-[13px] font-medium">Prices already include tax</p><p className="text-xs text-muted-foreground">When on, tax is shown inside the price instead of being added at checkout.</p></div>
          <Switch checked={field.value} onCheckedChange={field.onChange} aria-label="Prices already include tax" />
        </div>
      )} />
      <Field label="Receipt footer (optional)" htmlFor="tx-footer" error={errors.receiptFooter?.message} hint="Printed at the bottom of every receipt."><Input id="tx-footer" autoComplete="off" {...register("receiptFooter")} /></Field>
      <p className="text-xs text-muted-foreground">Changes apply to new sales only. Past receipts keep the tax they were charged.</p>
      {error ? <FormMessage>{error}</FormMessage> : null}
      {saved ? <FormMessage tone="success">Tax and receipt settings saved.</FormMessage> : null}
      <div className="flex justify-end"><Button type="submit" loading={isSubmitting} disabled={!isDirty}>Save tax settings</Button></div>
    </form>
  );
}

export function ProfileForm({ slug, initial, email }: { slug: string; initial: { firstName: string; lastName: string; phone: string | null }; email: string }) {
  const { saved, error, setError, done } = useSaved();
  const { register, handleSubmit, setError: setFieldError, formState: { errors, isSubmitting, isDirty } } = useZodForm(profileSchema, { defaultValues: { firstName: initial.firstName, lastName: initial.lastName, phone: initial.phone ?? "" } });
  const onSubmit = handleSubmit(async (v) => {
    setError(null);
    const r = await saveProfileAction(slug, v);
    if (r.ok) { done(); return; }
    applyFieldErrors(r.fieldErrors, (n, m) => setFieldError(n as never, { message: m }));
    setError(r.message ?? "Could not save.");
  });
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <Field label="First name" htmlFor="pf-first" error={errors.firstName?.message}><Input id="pf-first" autoComplete="given-name" {...register("firstName")} /></Field>
        <Field label="Last name" htmlFor="pf-last" error={errors.lastName?.message}><Input id="pf-last" autoComplete="family-name" {...register("lastName")} /></Field>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Email" htmlFor="pf-email" hint="Your sign-in email cannot be changed here."><Input id="pf-email" value={email} readOnly disabled /></Field>
        <Field label="Phone" htmlFor="pf-phone" error={errors.phone?.message}><Input id="pf-phone" inputMode="tel" autoComplete="tel" {...register("phone")} /></Field>
      </div>
      {error ? <FormMessage>{error}</FormMessage> : null}
      {saved ? <FormMessage tone="success">Profile saved.</FormMessage> : null}
      <div className="flex justify-end"><Button type="submit" loading={isSubmitting} disabled={!isDirty}>Save profile</Button></div>
    </form>
  );
}

export function PasswordForm({ slug }: { slug: string }) {
  const [done, setDone] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const { register, handleSubmit, setError: setFieldError, reset, formState: { errors, isSubmitting } } = useZodForm(changePasswordSchema, { defaultValues: { currentPassword: "", newPassword: "" } });
  const onSubmit = handleSubmit(async (v) => {
    setError(null); setDone(false);
    const r = await changePasswordAction(slug, v);
    if (r.ok) { setDone(true); reset(); return; }
    applyFieldErrors(r.fieldErrors, (n, m) => setFieldError(n as never, { message: m }));
    setError(r.message ?? "Could not change the password.");
  });
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <Field label="Current password" htmlFor="pw-cur" error={errors.currentPassword?.message}><PasswordInput id="pw-cur" autoComplete="current-password" {...register("currentPassword")} /></Field>
        <Field label="New password" htmlFor="pw-new" error={errors.newPassword?.message}><PasswordInput id="pw-new" autoComplete="new-password" placeholder="Minimum 8 characters" {...register("newPassword")} /></Field>
      </div>
      <p className="text-xs text-muted-foreground">Changing your password signs you out on every other device.</p>
      {error ? <FormMessage>{error}</FormMessage> : null}
      {done ? <FormMessage tone="success">Password changed. Other devices were signed out.</FormMessage> : null}
      <div className="flex justify-end"><Button type="submit" loading={isSubmitting}>Change password</Button></div>
    </form>
  );
}
