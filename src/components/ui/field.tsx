import * as React from "react";
import { cn } from "@/lib/utils";
import { Label } from "./label";

/** Label + control + hint/error. Works with react-hook-form's register() or Controller. */
export function Field({
  label, htmlFor, error, hint, children, className, labelAside,
}: { label?: string; htmlFor?: string; error?: string; hint?: React.ReactNode; children: React.ReactNode; className?: string; labelAside?: React.ReactNode }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      {label ? (
        <div className="flex items-center justify-between">
          <Label htmlFor={htmlFor}>{label}</Label>
          {labelAside}
        </div>
      ) : null}
      {children}
      {error ? <p role="alert" className="text-xs text-danger-fg">{error}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
