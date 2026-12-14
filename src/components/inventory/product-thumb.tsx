import { Package } from "lucide-react";
import { cn } from "@/lib/utils";

/** 40px product picture, or a neutral box when the product has no image. */
export function ProductThumb({ src, name, className }: { src: string | null; name: string; className?: string }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- served by our own authenticated file route
    <img src={src} alt={name} width={40} height={40} className={cn("h-10 w-10 shrink-0 rounded-md border object-cover", className)} />
  ) : (
    <span aria-hidden className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-md border bg-surface text-subtle", className)}><Package className="h-4 w-4" /></span>
  );
}
