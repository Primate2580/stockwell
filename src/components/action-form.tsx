"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Result = { ok: boolean; message?: string; fieldErrors?: Record<string, string> };

/**
 * A small form bound to a server action: collects its named fields, shows the server's message
 * (the server runs the Zod check), clears on success.
 */
export function ActionForm<T extends Result>({ action, children, submit, variant, success, onDone, className }: {
  action: (values: Record<string, string>) => Promise<T>;
  children?: React.ReactNode;
  submit: string;
  variant?: ButtonProps["variant"];
  success?: string;
  onDone?: (result: T) => void;
  className?: string;
}) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const [note, setNote] = React.useState<{ ok: boolean; text: string } | null>(null);

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const values = Object.fromEntries(new FormData(form, submitter)) as Record<string, string>;
    setNote(null);
    start(async () => {
      const result = await action(values);
      if (!result.ok) return setNote({ ok: false, text: Object.values(result.fieldErrors ?? {})[0] ?? result.message ?? "That did not work." });
      form.reset();
      setNote(success ? { ok: true, text: success } : null);
      onDone?.(result);
      router.refresh();
    });
  };

  return (
    <form onSubmit={onSubmit} className={cn("flex flex-wrap items-end gap-3", className)}>
      {children}
      <Button type="submit" variant={variant} loading={pending}>{submit}</Button>
      {note ? <p role={note.ok ? "status" : "alert"} className={cn("w-full text-xs", note.ok ? "text-brand" : "text-danger-fg")}>{note.text}</p> : null}
    </form>
  );
}

export function LabeledInput({ label, className, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className={cn("flex flex-col gap-1 text-xs font-medium", className)}>
      {label}
      <input {...props} className="h-9 w-full rounded-[10px] border border-input bg-white px-3 text-[13px] font-normal focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring" />
    </label>
  );
}

export function LabeledSelect({ label, options, className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement> & { label: string; options: { value: string; label: string }[] }) {
  return (
    <label className={cn("flex flex-col gap-1 text-xs font-medium", className)}>
      {label}
      <select {...props} className="h-9 rounded-[10px] border border-input bg-white px-2 text-[13px] font-normal focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}
