"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller } from "react-hook-form";
import { defaultBrand } from "@/config/brand";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useZodForm } from "@/lib/use-zod-form";
import { applyFieldErrors } from "@/lib/form-errors";
import { signUpSchema } from "@/server/validation/auth";
import { signUpAction } from "@/app/(auth)/actions";
import { AuthCard, AuthFooter, AuthHeading, FormMessage } from "./auth-card";
import { PasswordInput } from "./password-input";

export function SignUpForm() {
  const router = useRouter();
  const [formError, setFormError] = React.useState<string | null>(null);
  const [redirecting, setRedirecting] = React.useState(false);
  const { register, control, handleSubmit, setError, formState: { errors, isSubmitting } } = useZodForm(signUpSchema, {
    defaultValues: { firstName: "", lastName: "", email: "", phone: "", password: "", acceptTerms: false },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const result = await signUpAction(values);
    if (result.ok) {
      setRedirecting(true);
      router.replace(result.redirectTo);
      return;
    }
    applyFieldErrors(result.fieldErrors, (name, message) => setError(name as never, { message }));
    if (!result.fieldErrors) setFormError(result.message ?? "Something went wrong. Please try again.");
  });

  return (
    <AuthCard>
      <AuthHeading title={`Create your ${defaultBrand.name} account`} description="Start your 14-day free trial. No card required." />
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Field label="First name" htmlFor="firstName" error={errors.firstName?.message}>
            <Input id="firstName" autoComplete="given-name" aria-invalid={!!errors.firstName} className="h-[38px]" {...register("firstName")} />
          </Field>
          <Field label="Last name" htmlFor="lastName" error={errors.lastName?.message}>
            <Input id="lastName" autoComplete="family-name" aria-invalid={!!errors.lastName} className="h-[38px]" {...register("lastName")} />
          </Field>
        </div>
        <Field label="Work email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} className="h-[38px]" {...register("email")} />
        </Field>
        <Field label="Phone number" htmlFor="phone" error={errors.phone?.message}>
          <Input id="phone" type="tel" autoComplete="tel" placeholder="+234 803 412 8890" aria-invalid={!!errors.phone} className="h-[38px]" {...register("phone")} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message}>
          <PasswordInput id="password" autoComplete="new-password" placeholder="Minimum 8 characters" aria-invalid={!!errors.password} {...register("password")} />
        </Field>

        <Controller
          control={control}
          name="acceptTerms"
          render={({ field }) => (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center gap-2.5">
                <Checkbox id="acceptTerms" checked={field.value === true} onCheckedChange={(v) => field.onChange(v === true)} onBlur={field.onBlur} aria-invalid={!!errors.acceptTerms} />
                <label htmlFor="acceptTerms" className="text-[11px] leading-4 text-muted-foreground">
                  I agree to {defaultBrand.name}&rsquo;s <Link href="/terms" className="underline-offset-2 hover:underline">Terms of Service</Link> and{" "}
                  <Link href="/privacy" className="underline-offset-2 hover:underline">Privacy Policy</Link>.
                </label>
              </div>
              {errors.acceptTerms?.message ? <p role="alert" className="text-xs text-danger-fg">{errors.acceptTerms.message}</p> : null}
            </div>
          )}
        />

        {formError ? <FormMessage>{formError}</FormMessage> : null}
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting || redirecting}>Create account</Button>
      </form>
      <AuthFooter>
        Already have an account? <Link href="/login" className="font-semibold text-brand hover:underline">Sign in</Link>
      </AuthFooter>
    </AuthCard>
  );
}
