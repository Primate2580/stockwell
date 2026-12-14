import { redirect } from "next/navigation";
import { requireVerifiedUser, resolveHomePath } from "@/server/auth/context";
import { OnboardingHeader } from "@/components/onboarding/onboarding-header";
import { SignOutButton } from "@/components/auth/sign-out-button";

export const metadata = { title: "Set up your business" };

/** Wizard shell. Only verified people without a business belong here; everyone else is sent home. */
export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const user = await requireVerifiedUser();
  const home = await resolveHomePath(user.id);
  if (home !== "/onboarding/business") redirect(home);
  return (
    <div className="min-h-screen min-w-[1100px] bg-background">
      <OnboardingHeader signOut={<SignOutButton />} />
      <main className="flex min-h-[calc(100vh-53px)] items-center justify-center px-6 pb-11 pt-8">{children}</main>
    </div>
  );
}
