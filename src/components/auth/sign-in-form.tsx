"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller } from "react-hook-form";
import { KeyRound } from "lucide-react";
import { defaultBrand } from "@/config/brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useZodForm } from "@/lib/use-zod-form";
import { applyFieldErrors } from "@/lib/form-errors";
import { signInSchema } from "@/server/validation/auth";
import { signInAction } from "@/app/(auth)/actions";
import { AuthCard, AuthFooter, AuthHeading, FormMessage } from "./auth-card";
import { PasswordInput } from "./password-input";

export function SignInForm({ passwordWasReset = false }: { passwordWasReset?: boolean }) {
  const router = useRouter();
  const [formError, setFormError] = React.useState<string | null>(null);
  const [redirecting, setRedirecting] = React.useState(false);
  const { register, control, handleSubmit, setError, formState: { errors, isSubmitting } } = useZodForm(signInSchema, {
    defaultValues: { email: "", password: "", remember: true },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const result = await signInAction(values);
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
      <AuthHeading title="Sign in to your workspace" description="Enter your credentials to access your business dashboard." />
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {passwordWasReset ? <FormMessage tone="success">Your password was updated. Sign in with your new password.</FormMessage> : null}
        <Field label="Work email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="username" aria-invalid={!!errors.email} className="h-[38px]" {...register("email")} />
        </Field>
        <Field
          label="Password" htmlFor="password" error={errors.password?.message}
          labelAside={<Link href="/forgot-password" className="text-xs font-semibold text-brand hover:underline">Forgot password?</Link>}
        >
          <PasswordInput id="password" autoComplete="current-password" aria-invalid={!!errors.password} {...register("password")} />
        </Field>
        <Controller
          control={control}
          name="remember"
          render={({ field }) => (
            <div className="flex items-center gap-2.5">
              <Checkbox id="remember" checked={field.value !== false} onCheckedChange={(v) => field.onChange(v === true)} />
              <label htmlFor="remember" className="text-[11px] text-muted-foreground">Keep me signed in on this device for 30 days</label>
            </div>
          )}
        />
        {formError ? <FormMessage>{formError}</FormMessage> : null}
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting || redirecting}>Sign in</Button>
      </form>

      <div className="my-5 flex items-center gap-3 text-[11px] text-muted-foreground" aria-hidden>
        <span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" />
      </div>
      {/* Not built yet: shown disabled and labelled rather than leaving a button that does nothing. */}
      <Button type="button" variant="outline" size="lg" className="w-full" disabled aria-disabled>
        <KeyRound aria-hidden />Sign in with SSO / Passkey<Badge size="sm" className="ml-1">Coming soon</Badge>
      </Button>

      <AuthFooter>
        New to {defaultBrand.name}? <Link href="/sign-up" className="font-semibold text-brand hover:underline">Create an account</Link>
      </AuthFooter>
    </AuthCard>
  );
}
