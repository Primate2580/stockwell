import { trustedBy } from "@/content/marketing";
import { Section } from "./section";

export function TrustedBy() {
  return (
    <Section className="pb-20 pt-[52px]">
      <p className="text-center text-[11px] text-muted-foreground">{trustedBy.text}</p>
      <ul className="mt-5 flex items-center justify-center gap-10">
        {trustedBy.names.map((n) => <li key={n} className="font-display text-[15.5px] font-medium text-muted-foreground">{n}</li>)}
      </ul>
    </Section>
  );
}
