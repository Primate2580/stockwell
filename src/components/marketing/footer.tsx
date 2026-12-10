import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { defaultBrand } from "@/config/brand";
import { footer } from "@/content/marketing";
import { Container } from "./section";

export function MarketingFooter() {
  return (
    <footer className="bg-surface">
      <Container className="grid grid-cols-[474px_237px_237px_1fr] pb-12 pt-12">
        <div>
          <Logo size="sm" className="[&>span:last-child]:text-base" />
          <p className="mt-3 max-w-[300px] text-xs leading-4 text-muted-foreground">{footer.tagline}</p>
        </div>
        {footer.columns.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h3 className="font-display text-[11.5px] font-semibold leading-4">{col.title}</h3>
            <ul className="mt-[9px] space-y-2">
              {col.links.map((l) => (
                <li key={l.label}><Link href={l.href} className="block text-xs leading-[18px] text-muted-foreground transition-colors hover:text-foreground">{l.label}</Link></li>
              ))}
            </ul>
          </nav>
        ))}
      </Container>
      <div className="border-t">
        <Container className="flex h-[57px] items-center justify-between text-[11.5px] text-muted-foreground">
          <p>© {new Date().getFullYear()} {defaultBrand.legalName}. All rights reserved.</p>
          <p>{footer.status}</p>
        </Container>
      </div>
      {process.env.NODE_ENV !== "production" ? (
        <div className="border-t bg-brand-50">
          <Container className="flex h-10 items-center gap-4 text-[11.5px] text-muted-foreground">
            <span className="font-semibold text-foreground">Dev previews</span>
            <Link className="text-brand hover:underline" href="/dev/ui">Component gallery</Link>
            <Link className="text-brand hover:underline" href="/dev/shell/overview">App shell: Overview</Link>
            <Link className="text-brand hover:underline" href="/dev/shell/inventory">App shell: Inventory</Link>
            <span className="ml-auto">Visible only while running npm run dev</span>
          </Container>
        </div>
      ) : null}
    </footer>
  );
}
