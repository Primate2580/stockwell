import Link from "next/link";
import { Logo } from "@/components/layout/logo";

/** Centered column used by sign-up, sign-in, forgot/reset password and email verification. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 pb-11">
      <div className="w-full max-w-[428px]">
        <Link href="/" className="mb-6 flex justify-center" aria-label="Back to the home page"><Logo size="lg" /></Link>
        {children}
      </div>
    </main>
  );
}
