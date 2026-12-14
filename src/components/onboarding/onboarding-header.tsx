"use client";
import * as React from "react";
import { usePathname } from "next/navigation";
import { Logo } from "@/components/layout/logo";
import { Progress } from "@/components/ui/progress";

const steps = ["/onboarding/business", "/onboarding/branch", "/onboarding/inventory"];

export function OnboardingHeader({ signOut }: { signOut: React.ReactNode }) {
  const pathname = usePathname();
  const step = Math.max(1, steps.findIndex((s) => pathname.startsWith(s)) + 1);
  return (
    <header className="flex h-[53px] items-center justify-between border-b bg-white px-6">
      <Logo size="sm" />
      <div className="flex items-center gap-5">
        {signOut}
        <div className="flex items-center gap-3">
          <span className="text-[11.5px] text-muted-foreground">Step {step} of {steps.length}</span>
          <Progress value={(step / steps.length) * 100} className="w-[92px]" label={`Step ${step} of ${steps.length}`} />
        </div>
      </div>
    </header>
  );
}
