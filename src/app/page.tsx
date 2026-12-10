import type { Metadata } from "next";
import { defaultBrand } from "@/config/brand";
import { hero } from "@/content/marketing";
import { MarketingShell } from "@/components/marketing/marketing-shell";
import { Hero } from "@/components/marketing/hero";
import { TrustedBy } from "@/components/marketing/trusted-by";
import { Features } from "@/components/marketing/features";
import { Industries } from "@/components/marketing/industries";
import { Testimonials } from "@/components/marketing/testimonials";
import { Pricing } from "@/components/marketing/pricing";
import { Faq } from "@/components/marketing/faq";
import { ContactSection } from "@/components/marketing/contact-section";

export const metadata: Metadata = {
  title: { absolute: `${defaultBrand.name} — ${hero.title}` },
  description: hero.description,
};

export default function Home() {
  return (
    <MarketingShell>
      <Hero />
      <TrustedBy />
      <Features />
      <Industries />
      <Testimonials />
      <Pricing />
      <Faq />
      <ContactSection />
    </MarketingShell>
  );
}
