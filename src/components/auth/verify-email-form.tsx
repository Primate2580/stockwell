"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller } from "react-hook-form";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useZodForm } from "@/lib/use-zod-form";
import { verifyEmailSchema } from "@/server/validation/auth";
import { resendCodeAction, verifyEmailAction } from "@/app/(auth)/actions";
import { AuthCard, AuthFooter, AuthHeading, FormMessage } from "./auth-card";
import { OtpInput } from "./otp-input";

export function VerifyEmailForm({
  email, initialCooldown, simulated, devOutbox,
}: { email: string; initialCooldown: number; simulated: boolean; devOutbox: boolean }) {
  const router = useRouter();
  const [formError, setFormError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [cooldown, setCooldown] = React.useState(initialCooldown);
  const [resending, setResending] = React.useState(false);
  const [redirecting, setRedirecting] = React.useState(false);
  const { control, handleSubmit, reset, formState: { errors, isSubmitting } } = useZodForm(verifyEmailSchema, { defaultValues: { code: "" } });

  React.useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    setNotice(null);
    const result = await verifyEmailAction(values);
    if (result.ok) {
      setRedirecting(true);
      router.replace(result.redirectTo);
      return;
    }
    setFormError(result.message ?? "Something went wrong. Please try again.");
    reset({ code: "" });
  });

  const resend = async () => {
    setFormError(null);
    setNotice(null);
    setResending(true);
    const result = await resendCodeAction();
    setResending(false);
    if (result.ok) {
      setCooldown(result.cooldownSec);
      setNotice("A new code is ready.");
    } else {
      if (result.retryAfterSec) setCooldown(result.retryAfterSec);
      setFormError(result.message ?? "We could not create a new code.");
    }
  };

  return (
    <AuthCard>
      <AuthHeading
        icon={<MailCheck aria-hidden />}
        title="Verify your email address"
        description={
          simulated ? (
            <>Email delivery is simulated in this environment. A 6-digit code was generated for <strong className="font-semibold text-foreground">{email}</strong>. Enter it below to continue.</>
          ) : (
            <>We sent a 6-digit verification code to <strong className="font-semibold text-foreground">{email}</strong>. Enter it below to continue.</>
          )
        }
      />
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Controller control={control} name="code" render={({ field }) => (
          <div className="space-y-1.5">
            <OtpInput value={field.value} onChange={field.onChange} autoFocus invalid={!!errors.code || !!formError} />
            {errors.code?.message ? <p role="alert" className="text-xs text-danger-fg">{errors.code.message}</p> : null}
          </div>
        )} />
        {formError ? <FormMessage>{formError}</FormMessage> : null}
        {notice ? <FormMessage tone="success">{notice}</FormMessage> : null}
        {simulated && devOutbox ? (
          <p className="rounded-lg bg-banner-bg px-3 py-2 text-xs text-banner-fg">
            Development mode: read the code in the <Link href="/dev/outbox" target="_blank" className="font-semibold underline">simulated outbox</Link>.
          </p>
        ) : null}
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting || redirecting}>Verify email</Button>
      </form>
      <AuthFooter className="flex items-center justify-between text-[11.5px]">
        <span>Didn&rsquo;t receive the code?</span>
        <button
          type="button" onClick={resend} disabled={cooldown > 0 || resending}
          className="font-semibold text-brand hover:underline disabled:cursor-not-allowed disabled:no-underline disabled:opacity-80"
        >
          {cooldown > 0 ? `Resend code (${cooldown}s)` : "Resend code"}
        </button>
      </AuthFooter>
    </AuthCard>
  );
}
