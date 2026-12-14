import { LogOut } from "lucide-react";
import { signOutAction } from "@/app/(auth)/actions";

/** Posts to the sign-out server action (works without JavaScript). */
export function SignOutButton({ variant = "text", className }: { variant?: "text" | "icon"; className?: string }) {
  return (
    <form action={signOutAction} className={className}>
      {variant === "icon" ? (
        <button type="submit" aria-label="Sign out" title="Sign out" className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
          <LogOut className="h-4 w-4" aria-hidden />
        </button>
      ) : (
        <button type="submit" className="text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">Sign out</button>
      )}
    </form>
  );
}
