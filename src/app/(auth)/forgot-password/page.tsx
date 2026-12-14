import { redirectIfSignedIn } from "@/server/auth/context";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata = { title: "Reset your password" };

export default async function Page() {
  await redirectIfSignedIn();
  return <ForgotPasswordForm />;
}
