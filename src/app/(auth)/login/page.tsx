import { redirectIfSignedIn } from "@/server/auth/context";
import { SignInForm } from "@/components/auth/sign-in-form";

export const metadata = { title: "Sign in" };

export default async function Page({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  await redirectIfSignedIn();
  const { reset } = await searchParams;
  return <SignInForm passwordWasReset={reset === "1"} />;
}
