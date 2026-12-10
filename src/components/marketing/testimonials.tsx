import { Avatar } from "@/components/ui/avatar";
import { testimonials } from "@/content/marketing";
import { Section, SectionHeading } from "./section";

export function Testimonials() {
  return (
    <Section>
      <SectionHeading title={testimonials.title} description={testimonials.description} />
      <div className="mt-10 grid grid-cols-3 gap-5">
        {testimonials.items.map((t) => (
          <figure key={t.name} className="flex flex-col rounded-[14px] border bg-white p-6 shadow-card">
            <blockquote className="flex-1 text-[13px] leading-5">“{t.quote}”</blockquote>
            <figcaption className="mt-6 flex items-center gap-3 border-t pt-5">
              <Avatar name={t.name} size={36} className="bg-mint text-mint-fg" />
              <div className="leading-tight">
                <p className="font-display text-[14.5px] font-semibold">{t.name}</p>
                <p className="mt-0.5 text-[11.5px] text-muted-foreground">{t.role}</p>
              </div>
            </figcaption>
          </figure>
        ))}
      </div>
    </Section>
  );
}
