import { Archive, Banknote, Landmark, ReceiptText, ShieldCheck, Users, type LucideIcon } from "lucide-react";
import { features, type FeatureIcon } from "@/content/marketing";
import { Section, SectionHeading } from "./section";

const icons: Record<FeatureIcon, LucideIcon> = { payments: Banknote, inventory: Archive, treasury: Landmark, receipts: ReceiptText, customers: Users, roles: ShieldCheck };

export function Features() {
  return (
    <Section id="platform">
      <SectionHeading title={features.title} description={features.description} />
      <div className="mt-10 grid grid-cols-3 gap-5">
        {features.items.map(({ icon, title, body }) => {
          const Icon = icons[icon];
          return (
            <article key={title} className="rounded-[14px] border bg-white p-6 shadow-card">
              <div className="grid h-10 w-10 place-items-center rounded-[10px] bg-mint text-mint-fg"><Icon className="h-[18px] w-[18px]" aria-hidden /></div>
              <h3 className="mt-4 text-[18px] font-[560]">{title}</h3>
              <p className="mt-2 text-[13px] leading-5 text-muted-foreground">{body}</p>
            </article>
          );
        })}
      </div>
    </Section>
  );
}
