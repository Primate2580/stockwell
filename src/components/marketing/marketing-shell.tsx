import * as React from "react";
import { MarketingNav } from "./marketing-nav";
import { MarketingFooter } from "./footer";

/** Nav + footer wrapper shared by the home page and the legal pages. */
export function MarketingShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-w-[1100px]">
      <MarketingNav />
      <main>{children}</main>
      <MarketingFooter />
    </div>
  );
}
