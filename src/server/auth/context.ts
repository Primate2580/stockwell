import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import type { Role } from "@/generated/prisma/enums";
import { getCurrentSession } from "./session";
import type { TenantContext } from "./permissions";
import { membershipRepository, type SessionUser } from "@/server/repositories/auth";

export const getSessionUser = cache(async (): Promise<SessionUser | null> => (await getCurrentSession())?.user ?? null);

/** Server components and actions call these; they never trust anything the browser sends. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireVerifiedUser(): Promise<SessionUser> {
  const user = await requireUser();
  if (!user.emailVerifiedAt) redirect("/verify-email");
  return user;
}

/** Where a signed-in, verified user belongs: their first business, or onboarding if they have none. */
export async function resolveHomePath(userId: string): Promise<string> {
  const memberships = await membershipRepository.listActiveForUser(userId);
  const first = memberships[0];
  return first ? `/${first.business.slug}` : "/onboarding/business";
}

/** For /login, /sign-up and friends: signed-in people are sent where they belong. */
export async function redirectIfSignedIn(): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  redirect(user.emailVerifiedAt ? await resolveHomePath(user.id) : "/verify-email");
}

export type TenantBusiness = {
  id: string;
  name: string;
  slug: string;
  country: string;
  currency: string;
  timezone: string;
  brandName: string | null;
  onboardingDoneAt: Date | null;
};

export type Tenant = { user: SessionUser; ctx: TenantContext; role: Role; business: TenantBusiness };

/**
 * Every page and action under /[businessSlug] starts here. Returns the verified user's active
 * membership for that business, or 404 (never 403, so slugs of other businesses are not revealed).
 */
export const getTenant = cache(async (slug: string): Promise<Tenant> => {
  const user = await requireVerifiedUser();
  const membership = await membershipRepository.findActiveBySlug(user.id, slug);
  if (!membership) notFound();
  const ctx: TenantContext = {
    userId: user.id,
    businessId: membership.business.id,
    role: membership.role,
    branchIds: membership.branches.length > 0 ? membership.branches.map((b) => b.branchId) : null,
  };
  return { user, ctx, role: membership.role, business: membership.business };
});
