"use server";
import { requestMeta } from "@/server/http/meta";
import { requireVerifiedUser } from "@/server/auth/context";
import { completeOnboarding } from "@/server/services/onboarding";

/** Creates the business, first branch, owner membership, checklist, invitations and starter stock in one transaction. */
export async function completeOnboardingAction(input: unknown) {
  const user = await requireVerifiedUser();
  return completeOnboarding(user, input, await requestMeta());
}
