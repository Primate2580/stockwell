import * as React from "react";
import { cn } from "@/lib/utils";

/** White card used by every authentication screen (428px wide, 32px padding). */
export function AuthCard({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("rounded-2xl border bg-white p-8 shadow-card", className)}>{children}</div>;
}

export function AuthHeading({ title, description, icon }: { title: string; description?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <div className="mb-6">
      {icon ? <div className="mb-6 grid h-[38px] w-[38px] place-items-center rounded-[10px] bg-mint text-mint-fg [&_svg]:h-[18px] [&_svg]:w-[18px]">{icon}</div> : null}
      <h1 className="text-[22px] font-medium leading-tight">{title}</h1>
      {description ? <p className="mt-2 text-[13px] leading-5 text-muted-foreground">{description}</p> : null}
    </div>
  );
}

/** Bottom strip with a hairline above it, e.g. "Already have an account? Sign in". */
export function AuthFooter({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("mt-5 border-t pt-4 text-center text-xs text-muted-foreground", className)}>{children}</div>;
}

export function FormMessage({ children, tone = "danger" }: { children: React.ReactNode; tone?: "danger" | "success" }) {
  return (
    <p role={tone === "danger" ? "alert" : "status"} className={cn("rounded-lg px-3 py-2 text-xs", tone === "danger" ? "bg-danger-bg text-danger-fg" : "bg-success-bg text-success-fg")}>
      {children}
    </p>
  );
}
