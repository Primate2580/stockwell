import { redirect } from "next/navigation";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { getTenantAnyState } from "@/server/auth/context";

export default async function Page({ params }: { params: Promise<{ businessSlug: string }> }) {
  const { businessSlug } = await params;
  const { access, business } = await getTenantAnyState(businessSlug);
  if (!access.locked) redirect(`/${businessSlug}`);
  return (
    <main className="mx-auto max-w-md space-y-4 p-10 text-center">
      <h1 className="font-display text-xl font-medium">{business.name} is paused</h1>
      <p className="text-[13px] text-muted-foreground">The subscription needs attention. Please ask the business owner to sign in.</p>
      <SignOutButton />
    </main>
  );
}
