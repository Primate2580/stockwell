import { cn } from "@/lib/utils";

/** Thin horizontal bar: onboarding progress, payment-channel share, step indicator. */
export function Progress({ value, className, barClassName, label }: { value: number; className?: string; barClassName?: string; label?: string }) {
  const pct = Math.min(100, Math.max(0, value));
  return (
    <div role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={label} className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}>
      <div className={cn("h-full rounded-full bg-brand transition-[width] duration-300", barClassName)} style={{ width: `${pct}%` }} />
    </div>
  );
}
