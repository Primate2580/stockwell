import * as React from "react";
import { cn } from "@/lib/utils";

export const inputBase =
  "w-full rounded-md border border-input bg-white px-3 text-[13px] text-foreground shadow-card placeholder:text-subtle/80 transition-colors focus-visible:border-brand focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand/20 disabled:cursor-not-allowed disabled:bg-surface disabled:opacity-70 aria-[invalid=true]:border-danger-fg aria-[invalid=true]:ring-danger-fg/15";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type = "text", ...props }, ref) => (
    <input ref={ref} type={type} className={cn(inputBase, "h-9", className)} {...props} />
  ),
);
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => <textarea ref={ref} className={cn(inputBase, "min-h-[88px] py-2", className)} {...props} />,
);
Textarea.displayName = "Textarea";
