import * as React from "react";
import { cn } from "@/lib/utils";
import { Card } from "./card";
import { Badge, type BadgeProps } from "./badge";

export type StatCardProps = {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  badge?: { text: string; tone?: BadgeProps["tone"] };
  /** Colours the value (e.g. profit in brand teal, low stock in amber). */
  valueTone?: "default" | "brand" | "warning" | "danger";
  /**
   * lg: Overview headline KPIs. md: Inventory KPIs. sm: Overview secondary KPIs.
   * Sizes were measured from the supplied designs.
   */
  size?: "lg" | "md" | "sm";
  /** Chip rendered next to the value (e.g. "Reorder"). */
  valueBadge?: { text: string; tone?: BadgeProps["tone"] };
  className?: string;
};

const valueColour = { default: "text-foreground", brand: "text-brand", warning: "text-warning-fg", danger: "text-danger-fg" };
const sizes = {
  lg: { pad: "px-5 py-5", gap: "mt-2", value: "text-[24px] leading-[26px]" },
  md: { pad: "px-5 py-3.5", gap: "mt-1.5", value: "text-[22px] leading-[26px]" },
  sm: { pad: "px-5 py-3.5", gap: "mt-1.5", value: "text-[18px] leading-[24px]" },
} as const;

export function StatCard({ label, value, hint, badge, valueBadge, valueTone = "default", size = "lg", className }: StatCardProps) {
  const s = sizes[size];
  return (
    <Card className={cn(s.pad, className)}>
      <div className="flex min-h-5 items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground">{label}</p>
        {badge ? <Badge tone={badge.tone ?? "success"}>{badge.text}</Badge> : null}
      </div>
      <div className={cn("flex items-center gap-2.5", s.gap)}>
        <p className={cn("tabular font-display font-medium tracking-tight", s.value, valueColour[valueTone])}>{value}</p>
        {valueBadge ? <Badge tone={valueBadge.tone ?? "warning"}>{valueBadge.text}</Badge> : null}
      </div>
      {hint ? <p className="mt-1.5 text-[11.5px] leading-4 text-muted-foreground">{hint}</p> : null}
    </Card>
  );
}
