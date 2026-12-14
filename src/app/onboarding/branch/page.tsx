import { requireVerifiedUser } from "@/server/auth/context";
import { BranchStep } from "@/components/onboarding/branch-step";

export const metadata = { title: "Set up your business" };

export default async function Page() {
  const user = await requireVerifiedUser();
  return <BranchStep userId={user.id} />;
}
