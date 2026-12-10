"use client";
import * as AccordionPrimitive from "@radix-ui/react-accordion";
import { ChevronDown } from "lucide-react";
import { faq } from "@/content/marketing";
import { Section, SectionHeading } from "./section";

export function Faq() {
  return (
    <Section id="faq">
      <SectionHeading title={faq.title} description={faq.description} align="center" />
      <AccordionPrimitive.Root type="single" collapsible defaultValue="item-0" className="mx-auto mt-10 max-w-[792px] overflow-hidden rounded-xl border bg-white shadow-card">
        {faq.items.map((item, i) => (
          <AccordionPrimitive.Item key={item.q} value={`item-${i}`} className="border-b last:border-b-0">
            <AccordionPrimitive.Header>
              <AccordionPrimitive.Trigger className="group flex w-full items-center justify-between gap-4 px-5 py-5 text-left data-[state=open]:pb-3 font-display text-[15px] font-semibold leading-[22px] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                {item.q}
                <ChevronDown className="h-4 w-4 shrink-0 text-subtle transition-transform duration-200 group-data-[state=open]:rotate-180" aria-hidden />
              </AccordionPrimitive.Trigger>
            </AccordionPrimitive.Header>
            <AccordionPrimitive.Content className="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down">
              <p className="px-5 pb-5 text-[13px] leading-5 text-muted-foreground">{item.a}</p>
            </AccordionPrimitive.Content>
          </AccordionPrimitive.Item>
        ))}
      </AccordionPrimitive.Root>
    </Section>
  );
}
