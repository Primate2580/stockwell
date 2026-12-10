import * as React from "react";
import { cn } from "@/lib/utils";

/** Centred 1152px column used by every marketing section. */
export function Container({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-[1280px] px-16", className)}>{children}</div>;
}

/** A full-width band separated from the next by a hairline, as in the design. */
export function Section({ id, className, children, bordered = true }: { id?: string; className?: string; children: React.ReactNode; bordered?: boolean }) {
  return (
    <section id={id} className={cn(bordered && "border-b")}>
      <Container className={cn("py-20", className)}>{children}</Container>
    </section>
  );
}

export function SectionHeading({ title, description, align = "left", className, descriptionClassName }: { title: string; description?: string; align?: "left" | "center"; className?: string; descriptionClassName?: string }) {
  return (
    <div className={cn(align === "center" && "text-center", className)}>
      <h2 className="text-[28px] font-medium leading-[1.2]">{title}</h2>
      {description ? <p className={cn("mt-2 max-w-[620px] text-sm leading-[21px] text-muted-foreground", align === "center" && "mx-auto", descriptionClassName)}>{description}</p> : null}
    </div>
  );
}
