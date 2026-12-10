import Link from "next/link";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";

/** Temporary page for /sign-up and /login until the authentication screens are built (next phase). */
export function AuthPlaceholder({ title, body }: { title: string; body: string }) {
  return (
    <main className="grid min-h-screen place-items-center px-6">
      <div className="w-full max-w-[428px]">
        <Link href="/" className="mb-6 flex justify-center"><Logo size="lg" /></Link>
        <div className="rounded-2xl border bg-white p-8 shadow-card">
          <h1 className="text-[22px] font-medium">{title}</h1>
          <p className="mt-2 text-[13px] leading-5 text-muted-foreground">{body}</p>
          <div className="mt-6 flex gap-3">
            <Button asChild size="lg"><Link href="/#support">Book a Demo</Link></Button>
            <Button asChild size="lg" variant="outline"><Link href="/">Back to home</Link></Button>
          </div>
        </div>
      </div>
    </main>
  );
}
