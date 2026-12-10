"use client";
import * as React from "react";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { useZodForm } from "@/lib/use-zod-form";
import { contactRequestSchema } from "@/server/validation/contact";
import { sendContactRequest } from "@/app/contact-actions";
import { contact } from "@/content/marketing";

type FieldName = "fullName" | "email" | "businessInfo" | "message" | "website";

export function ContactForm() {
  const f = contact.form;
  const [formError, setFormError] = React.useState<string | null>(null);
  const [sent, setSent] = React.useState<{ firstName: string; email: string } | null>(null);
  const { register, handleSubmit, setError, reset, formState: { errors, isSubmitting } } = useZodForm(contactRequestSchema, {
    defaultValues: { fullName: "", email: "", businessInfo: "", message: "", website: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const result = await sendContactRequest(values);
    if (result.ok) {
      setSent({ firstName: values.fullName.split(/\s+/)[0] ?? values.fullName, email: values.email });
      reset();
      return;
    }
    if (result.reason === "invalid") {
      for (const [name, message] of Object.entries(result.fieldErrors)) setError(name as FieldName, { message });
      return;
    }
    setFormError(
      result.reason === "rate_limited"
        ? "You have sent several requests recently. Please wait a little while before trying again, or email us directly."
        : "Something went wrong on our side. Please try again in a moment, or email us directly.",
    );
  });

  if (sent) {
    return (
      <div className="flex min-h-[320px] flex-col items-center justify-center text-center" role="status">
        <CheckCircle2 className="h-9 w-9 text-brand" aria-hidden />
        <h3 className="mt-4 text-xl font-medium">Thanks, {sent.firstName}. We have your request.</h3>
        <p className="mt-2 max-w-sm text-[13px] text-muted-foreground">A member of our team will reply to {sent.email} within one business day to agree a time for your walkthrough.</p>
        <Button variant="outline" size="md" className="mt-5" onClick={() => setSent(null)}>Send another request</Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4 [&_div.space-y-1\.5]:space-y-2">
      <div className="grid grid-cols-2 gap-4">
        <Field label={f.fullName.label} htmlFor="c-name" error={errors.fullName?.message}>
          <Input id="c-name" autoComplete="name" placeholder={f.fullName.placeholder} aria-invalid={!!errors.fullName} className="h-[38px]" {...register("fullName")} />
        </Field>
        <Field label={f.email.label} htmlFor="c-email" error={errors.email?.message}>
          <Input id="c-email" type="email" autoComplete="email" placeholder={f.email.placeholder} aria-invalid={!!errors.email} className="h-[38px]" {...register("email")} />
        </Field>
      </div>
      <Field label={f.businessInfo.label} htmlFor="c-biz" error={errors.businessInfo?.message}>
        <Input id="c-biz" autoComplete="organization" placeholder={f.businessInfo.placeholder} aria-invalid={!!errors.businessInfo} className="h-[38px]" {...register("businessInfo")} />
      </Field>
      <Field label={f.message.label} htmlFor="c-msg" error={errors.message?.message}>
        <Textarea id="c-msg" placeholder={f.message.placeholder} aria-invalid={!!errors.message} className="min-h-[78px]" {...register("message")} />
      </Field>
      {/* Honeypot: invisible to people, tempting to bots. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>Website<input type="text" tabIndex={-1} autoComplete="off" {...register("website")} /></label>
      </div>
      {formError ? <p role="alert" className="rounded-lg bg-danger-bg px-3 py-2 text-xs text-danger-fg">{formError}</p> : null}
      <div className="flex justify-end pt-1">
        <Button type="submit" size="hero" loading={isSubmitting}>{f.submit}</Button>
      </div>
    </form>
  );
}
