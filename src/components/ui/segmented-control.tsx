"use client";
import { cn } from "@/lib/utils";

export type SegmentedOption<T extends string> = { value: T; label: string };

/** Compact pill filter: 7D / 30D / 90D, All / Settled / Pending / Failed, None / 5% / 10%. */
export function SegmentedControl<T extends string>({
  options, value, onChange, label, className, itemClassName, size = "md",
}: { options: SegmentedOption<T>[]; value: T; onChange: (v: T) => void; label: string; className?: string; itemClassName?: string; size?: "sm" | "md" }) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("inline-flex shrink-0 items-center rounded-lg border bg-surface p-0.5", className)}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value} type="button" role="radio" aria-checked={active} onClick={() => onChange(o.value)}
            className={cn("whitespace-nowrap rounded-md font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
              size === "sm" ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-xs",
              active ? "bg-white text-foreground shadow-card" : "text-muted-foreground hover:text-foreground", itemClassName)}
          >{o.label}</button>
        );
      })}
    </div>
  );
}
