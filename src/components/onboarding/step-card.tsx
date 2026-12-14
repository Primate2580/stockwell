import * as React from "react";
import { cn } from "@/lib/utils";

/** White 643px card shared by the three onboarding steps. */
export function StepCard({ title, description, children, className }: { title: string; description: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("w-full max-w-[643px] rounded-2xl border bg-white p-8 shadow-card", className)}>
      <h1 className="text-[22px] font-medium leading-tight">{title}</h1>
      <p className="mt-2 text-[13px] leading-5 text-muted-foreground">{description}</p>
      <div className="mt-6">{children}</div>
    </section>
  );
}

export function StepFooter({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("mt-6 flex items-center justify-between border-t pt-5", className)}>{children}</div>;
}

/** Shown for a moment while the saved draft is read from the browser tab. */
export function StepSkeleton() {
  return <div className="h-[420px] w-full max-w-[643px] animate-pulse rounded-2xl border bg-surface" aria-hidden />;
}
