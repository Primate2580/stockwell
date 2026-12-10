import { ArrowLeftRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { defaultBrand } from "@/config/brand";

type LogoProps = {
  name?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  showName?: boolean;
};

const tile = { sm: "h-7 w-7 rounded-md", md: "h-8 w-8 rounded-lg", lg: "h-[30px] w-[30px] rounded-[9px]" };

/** Brand mark + wordmark. The name comes from brand config so it can be white-labelled. */
export function Logo({ name = defaultBrand.name, size = "md", showName = true, className }: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <span className={cn("grid place-items-center bg-brand text-white", tile[size])}>
        <ArrowLeftRight className="h-[15px] w-[15px]" strokeWidth={2.4} aria-hidden />
      </span>
      {showName && <span className="font-display text-[17px] font-medium tracking-tight text-foreground">{name}</span>}
    </span>
  );
}
