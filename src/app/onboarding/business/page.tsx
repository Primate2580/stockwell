import { requireVerifiedUser } from "@/server/auth/context";
import { BusinessStep } from "@/components/onboarding/business-step";

export const metadata = { title: "Set up your business" };

export default async function Page() {
  const user = await requireVerifiedUser();
  return <BusinessStep userId={user.id} />;
}
