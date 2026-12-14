"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller } from "react-hook-form";
import { ArrowLeft, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useZodForm } from "@/lib/use-zod-form";
import { applyFieldErrors } from "@/lib/form-errors";
import { resetPasswordSchema } from "@/server/validation/auth";
import { forgotPasswordAction, resetPasswordAction } from "@/app/(auth)/actions";
import { AuthCard, AuthFooter, AuthHeading, FormMessage } from "./auth-card";
import { OtpInput } from "./otp-input";
import { PasswordInput } from "./password-input";

export function ResetPasswordForm({ initialEmail, simulated, devOutbox }: { initialEmail: string; simulated: boolean; devOutbox: boolean }) {
  const router = useRouter();
  const [formError, setFormError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [redirecting, setRedirecting] = React.useState(false);
  const { register, control, handleSubmit, setError, getValues, formState: { errors, isSubmitting } } = useZodForm(resetPasswordSchema, {
    defaultValues: { email: initialEmail, code: "", password: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    setNotice(null);
    const result = await resetPasswordAction(values);
    if (result.ok) {
      setRedirecting(true);
      router.replace(result.redirectTo);
      return;
    }
    applyFieldErrors(result.fieldErrors, (name, message) => setError(name as never, { message }));
    if (!result.fieldErrors) setFormError(result.message ?? "Something went wrong. Please try again.");
  });

  const sendAgain = async () => {
    setFormError(null);
    setNotice(null);
    const result = await forgotPasswordAction({ email: getValues("email") });
    if (result.ok) setNotice("If that account exists, a new code is ready. Codes can be requested once a minute.");
    else setFormError(result.message ?? "We could not send a new code.");
  };

  return (
    <AuthCard>
      <AuthHeading
        icon={<KeyRound aria-hidden />}
        title="Choose a new password"
        description={
          simulated
            ? "Email delivery is simulated in this environment. If the account exists, a 6-digit reset code was generated. Enter it with your new password."
            : "If that email has an account, we sent a 6-digit code. Enter it with your new password."
        }
      />
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Field label="Work email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="username" aria-invalid={!!errors.email} className="h-[38px]" {...register("email")} />
        </Field>
        <Controller control={control} name="code" render={({ field }) => (
          <Field label="6-digit code" error={errors.code?.message}>
            <OtpInput value={field.value} onChange={field.onChange} invalid={!!errors.code} label="Reset code" />
          </Field>
        )} />
        <Field label="New password" htmlFor="password" error={errors.password?.message}>
          <PasswordInput id="password" autoComplete="new-password" placeholder="Minimum 8 characters" aria-invalid={!!errors.password} {...register("password")} />
        </Field>
        {formError ? <FormMessage>{formError}</FormMessage> : null}
        {notice ? <FormMessage tone="success">{notice}</FormMessage> : null}
        {simulated && devOutbox ? (
          <p className="rounded-lg bg-banner-bg px-3 py-2 text-xs text-banner-fg">
            Development mode: read the code in the <Link href="/dev/outbox" target="_blank" className="font-semibold underline">simulated outbox</Link>.
          </p>
        ) : null}
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting || redirecting}>Reset password</Button>
      </form>
      <AuthFooter className="flex items-center justify-between">
        <Link href="/login" className="inline-flex items-center gap-1.5 font-medium hover:text-foreground"><ArrowLeft className="h-3.5 w-3.5" aria-hidden />Back to sign in</Link>
        <button type="button" onClick={sendAgain} className="font-semibold text-brand hover:underline">Send a new code</button>
      </AuthFooter>
    </AuthCard>
  );
}
