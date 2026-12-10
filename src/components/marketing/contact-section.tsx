import { MapPin, Mail } from "lucide-react";
import { contact } from "@/content/marketing";
import { Container } from "./section";
import { ContactForm } from "./contact-form";

export function ContactSection() {
  return (
    <section id="support" className="border-b">
      <Container className="grid grid-cols-[456px_1fr] gap-[41px] py-20">
        <div className="pt-1">
          <h2 className="text-[28px] font-medium leading-[1.2]">{contact.title}</h2>
          <p className="mt-4 max-w-[456px] text-sm leading-[21px] text-muted-foreground">{contact.description}</p>
          <dl className="mt-8 space-y-6">
            <div className="flex gap-3.5">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden />
              <div><dt className="font-display text-[14.5px] font-semibold">{contact.support.title}</dt><dd className="mt-0.5 text-[13px] text-muted-foreground">{contact.support.detail}</dd></div>
            </div>
            <div className="flex gap-3.5">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden />
              <div><dt className="font-display text-[14.5px] font-semibold">{contact.offices.title}</dt><dd className="mt-0.5 text-[13px] text-muted-foreground">{contact.offices.detail}</dd></div>
            </div>
          </dl>
        </div>
        <div className="relative rounded-2xl border bg-surface p-8 pt-[33px]"><ContactForm /></div>
      </Container>
    </section>
  );
}
