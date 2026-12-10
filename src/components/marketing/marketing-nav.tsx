import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { defaultBrand } from "@/config/brand";
import { nav } from "@/content/marketing";
import { Container } from "./section";

export function MarketingNav() {
  return (
    <header className="sticky top-0 z-40 border-b bg-white/90 backdrop-blur">
      <Container className="flex h-16 items-center justify-between">
        <Link href="/" aria-label={`${defaultBrand.name} home`} >
          <Logo className="[&>span:last-child]:text-[19px]" />
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-6">
          {nav.links.map((l) => (
            <Link key={l.href} href={l.href} className="text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground">{l.label}</Link>
          ))}
        </nav>
        <div className="flex items-center gap-5">
          <Link href="/#support" className="text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground">Book a Demo</Link>
          <Button asChild size="md" className="px-4 text-[13px]"><Link href="/sign-up">Get Started</Link></Button>
        </div>
      </Container>
    </header>
  );
}
