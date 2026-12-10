import * as React from "react";
import { AlertBanner } from "@/components/ui/alert-banner";
import { Container } from "./section";
import { MarketingShell } from "./marketing-shell";

export function LegalPage({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  return (
    <MarketingShell>
      <Container className="max-w-[860px] py-16">
        <h1 className="text-[32px] font-medium leading-tight">{title}</h1>
        <p className="mt-3 text-sm text-muted-foreground">{intro}</p>
        <AlertBanner className="mt-6" tone="warning">Draft text. It has not been reviewed by a lawyer and must be reviewed and completed before the product is launched.</AlertBanner>
        <div className="mt-8 space-y-8 text-[13.5px] leading-6 text-muted-foreground [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-medium [&_h2]:text-foreground [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">{children}</div>
      </Container>
    </MarketingShell>
  );
}
