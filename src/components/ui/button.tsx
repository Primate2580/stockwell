import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-brand text-white hover:bg-brand-700",
        outline: "border border-border bg-white text-foreground shadow-card hover:bg-surface",
        soft: "bg-brand-100 text-brand-700 hover:bg-brand-200/60",
        ghost: "text-muted-foreground hover:bg-muted hover:text-foreground",
        danger: "bg-danger-fg text-white hover:bg-danger-fg/90",
        link: "h-auto p-0 text-brand hover:underline",
      },
      size: {
        sm: "h-8 px-3 text-xs",
        md: "h-9 px-3.5 text-[12.5px]",
        lg: "h-[38px] px-4 text-[13px]",
        hero: "h-10 px-5 text-[13px]",
        xl: "h-[54px] px-6 text-[17px]",
        icon: "h-8 w-8 p-0",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild, loading, disabled, children, ...props }, ref) => {
    const classes = cn(buttonVariants({ variant, size }), className);
    // asChild renders the child element (e.g. a Next.js <Link>) with button styling. Radix Slot needs
    // exactly one child, so the loading spinner is only available on real <button>s.
    if (asChild) {
      return <Slot ref={ref} className={classes} {...props}>{children}</Slot>;
    }
    return (
      <button ref={ref} className={classes} disabled={disabled || loading} {...props}>
        {loading ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden /> : null}
        {children}
      </button>
    );
  },
);
Button.displayName = "Button";
