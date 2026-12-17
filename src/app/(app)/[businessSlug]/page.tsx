import { redirect } from "next/navigation";
import { getTenant } from "@/server/auth/context";
import { defaultSegment } from "@/server/auth/nav-access";

/** /{business} lands on the first page this member is allowed to use. */
export default async function Page({ params }: { params: Promise<{ businessSlug: string }> }) {
  const { businessSlug } = await params;
  const { ctx, business } = await getTenant(businessSlug);
  redirect(`/${businessSlug}/${defaultSegment(ctx, business.businessType)}`);
}
