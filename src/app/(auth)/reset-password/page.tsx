import { redirectIfSignedIn } from "@/server/auth/context";
import { emailIsSimulated } from "@/server/services/auth";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata = { title: "Choose a new password" };

export default async function Page({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  await redirectIfSignedIn();
  const { email } = await searchParams;
  return <ResetPasswordForm initialEmail={email ?? ""} simulated={emailIsSimulated()} devOutbox={process.env.NODE_ENV !== "production"} />;
}
