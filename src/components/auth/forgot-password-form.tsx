"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, KeyRound } from "lucide-react";
import { defaultBrand } from "@/config/brand";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useZodForm } from "@/lib/use-zod-form";
import { applyFieldErrors } from "@/lib/form-errors";
import { forgotPasswordSchema } from "@/server/validation/auth";
import { forgotPasswordAction } from "@/app/(auth)/actions";
import { AuthCard, AuthFooter, AuthHeading, FormMessage } from "./auth-card";

export function ForgotPasswordForm() {
  const router = useRouter();
  const [formError, setFormError] = React.useState<string | null>(null);
  const [redirecting, setRedirecting] = React.useState(false);
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useZodForm(forgotPasswordSchema, { defaultValues: { email: "" } });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const result = await forgotPasswordAction(values);
    if (result.ok) {
      setRedirecting(true);
      router.push(result.redirectTo);
      return;
    }
    applyFieldErrors(result.fieldErrors, (name, message) => setError(name as never, { message }));
    if (!result.fieldErrors) setFormError(result.message ?? "Something went wrong. Please try again.");
  });

  return (
    <AuthCard>
      <AuthHeading
        icon={<KeyRound aria-hidden />}
        title="Reset your password"
        description={`Enter the email address linked to your ${defaultBrand.name} account and we will send a 6-digit recovery code.`}
      />
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Field label="Work email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="username" aria-invalid={!!errors.email} className="h-[38px]" {...register("email")} />
        </Field>
        {formError ? <FormMessage>{formError}</FormMessage> : null}
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting || redirecting}>Send reset code</Button>
      </form>
      <AuthFooter>
        <Link href="/login" className="inline-flex items-center gap-1.5 font-medium hover:text-foreground"><ArrowLeft className="h-3.5 w-3.5" aria-hidden />Back to sign in</Link>
      </AuthFooter>
    </AuthCard>
  );
}
