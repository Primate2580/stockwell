import { redirect } from "next/navigation";
import { requireUser, resolveHomePath } from "@/server/auth/context";
import { emailIsSimulated, resendCooldownRemaining } from "@/server/services/auth";
import { VerifyEmailForm } from "@/components/auth/verify-email-form";
import { SignOutButton } from "@/components/auth/sign-out-button";

export const metadata = { title: "Verify your email" };

export default async function Page() {
  const user = await requireUser();
  if (user.emailVerifiedAt) redirect(await resolveHomePath(user.id));
  const cooldown = await resendCooldownRemaining(user.id, "EMAIL_VERIFY");
  return (
    <>
      <VerifyEmailForm email={user.email} initialCooldown={cooldown} simulated={emailIsSimulated()} devOutbox={process.env.NODE_ENV !== "production"} />
      <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        Wrong account? <SignOutButton />
      </div>
    </>
  );
}
