import * as React from "react";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { inputBase } from "./input";

export type SearchInputProps = React.InputHTMLAttributes<HTMLInputElement> & { shortcut?: string; wrapperClassName?: string };

/** Search field with a leading icon and an optional keyboard hint (⌘K). */
export const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(({ className, wrapperClassName, shortcut, ...props }, ref) => (
  <div className={cn("relative", wrapperClassName)}>
    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
    <input ref={ref} type="search" className={cn(inputBase, "h-9 bg-surface pl-9 [&::-webkit-search-cancel-button]:hidden", shortcut && "pr-14", className)} {...props} />
    {shortcut ? (
      <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md border bg-white px-1.5 py-0.5 font-sans text-[11px] text-muted-foreground">{shortcut}</kbd>
    ) : null}
  </div>
));
SearchInput.displayName = "SearchInput";
