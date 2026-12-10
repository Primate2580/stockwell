import * as React from "react";
import { cn } from "@/lib/utils";

/** Large page title with subtitle and right-aligned actions (used on Overview etc.). */
export function PageHeader({ title, description, actions, className }: { title: string; description?: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start justify-between gap-6 pb-1", className)}>
      <div>
        <h1 className="text-[28px] font-medium leading-tight">{title}</h1>
        {description ? <p className="mt-1 text-[13px] text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </div>
  );
}
