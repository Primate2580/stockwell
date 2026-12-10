import * as React from "react";
import { AlertCircle, BellRing, CheckCircle2, Info } from "lucide-react";
import { cn } from "@/lib/utils";

const tones = {
  warning: { box: "border-border bg-banner-bg text-banner-fg", Icon: BellRing },
  danger: { box: "border-danger-fg/20 bg-danger-bg text-danger-fg", Icon: AlertCircle },
  success: { box: "border-success-fg/20 bg-success-bg text-success-fg", Icon: CheckCircle2 },
  info: { box: "border-brand/20 bg-brand-50 text-brand-800", Icon: Info },
} as const;

/** Full-width notice with an optional action, e.g. the amber low-stock banner. */
export function AlertBanner({ tone = "warning", children, action, className }: { tone?: keyof typeof tones; children: React.ReactNode; action?: React.ReactNode; className?: string }) {
  const { box, Icon } = tones[tone];
  return (
    <div role="status" className={cn("flex items-center gap-3 rounded-xl border px-4 py-3 text-[13px]", box, className)}>
      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
      {action}
    </div>
  );
}
