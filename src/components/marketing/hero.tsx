import Link from "next/link";
import { ArrowRight, CalendarDays } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { hero } from "@/content/marketing";
import { Container } from "./section";
import { DashboardPreview } from "./dashboard-preview";

export function Hero() {
  return (
    <section>
      <Container className="pt-16">
        <div className="mx-auto flex max-w-[900px] flex-col items-center text-center">
          <Badge tone="mint" className="px-3.5 py-1 text-[11px] font-medium">{hero.badge}</Badge>
          <h1 className="mt-5 text-[36px] font-medium leading-[1.2]">{hero.title}</h1>
          <p className="mt-4 max-w-[680px] text-[14.25px] leading-6 text-muted-foreground">{hero.description}</p>
          <div className="mt-[26px] flex items-center gap-3">
            <Button asChild size="hero"><Link href="/sign-up">Get Started <ArrowRight /></Link></Button>
            <Button asChild size="hero" variant="outline"><Link href="/#support"><CalendarDays />Book a Demo</Link></Button>
          </div>
        </div>
        <div className="mt-12"><DashboardPreview /></div>
      </Container>
    </section>
  );
}
