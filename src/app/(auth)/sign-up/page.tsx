import { redirectIfSignedIn } from "@/server/auth/context";
import { SignUpForm } from "@/components/auth/sign-up-form";

export const metadata = { title: "Create account" };

export default async function Page() {
  await redirectIfSignedIn();
  return <SignUpForm />;
}
