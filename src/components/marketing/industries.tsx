"use client";
import * as React from "react";
import { CircleCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { industries } from "@/content/marketing";
import { Section, SectionHeading } from "./section";

export function Industries() {
  const [active, setActive] = React.useState(industries.items[0]!.id);
  const item = industries.items.find((i) => i.id === active) ?? industries.items[0]!;
  return (
    <Section id="solutions">
      <div className="flex items-start justify-between gap-8">
        <SectionHeading title={industries.title} description={industries.description} className="min-w-0" descriptionClassName="max-w-[520px]" />
        <SegmentedControl
          label="Industry" value={active} onChange={setActive}
          options={industries.items.map((i) => ({ value: i.id, label: i.tab }))}
          className="mt-1 bg-surface p-1" itemClassName="px-4 text-[11.5px]"
        />
      </div>
      <div className="mt-8 grid grid-cols-[1fr_434px] items-center gap-[68px] rounded-2xl border bg-surface p-8">
        <div>
          <h3 className="text-[22.5px] font-medium leading-tight">{item.title}</h3>
          <p className="mt-4 max-w-[590px] text-[13.5px] leading-[21px] text-muted-foreground">{item.body}</p>
          <ul className="mt-5 space-y-2.5">
            {item.bullets.map((b) => (
              <li key={b} className="flex items-center gap-2.5 text-[13px] font-medium"><CircleCheck className="h-4 w-4 text-brand" aria-hidden /> {b}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border bg-white p-5 shadow-card">
          <div className="flex items-center justify-between border-b pb-3">
            <span className="text-[11px] font-medium text-muted-foreground">{item.metric.label}</span>
            <Badge tone="mint" size="sm">Typical</Badge>
          </div>
          <p className="mt-4 flex items-baseline gap-2">
            <span className="font-display text-[29px] font-medium leading-none tracking-tight">{item.metric.value}</span>
            <span className="text-[11px] text-muted-foreground">{item.metric.unit}</span>
          </p>
          <p className="mt-4 text-[11.5px] leading-[18px] text-muted-foreground">{item.metric.note}</p>
        </div>
      </div>
    </Section>
  );
}
