import { requireVerifiedUser } from "@/server/auth/context";
import { InventoryStep } from "@/components/onboarding/inventory-step";

export const metadata = { title: "Set up your business" };

export default async function Page() {
  const user = await requireVerifiedUser();
  return <InventoryStep userId={user.id} />;
}
