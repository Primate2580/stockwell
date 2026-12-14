"use server";
import { revalidatePath } from "next/cache";
import { getTenant } from "@/server/auth/context";
import { getCurrentSession } from "@/server/auth/session";
import * as admin from "@/server/services/admin";
import { fail } from "@/server/services/result";

/** Thin server actions for Staff, Branches and Settings. Each resolves the signed-in member for this business first. */
const refresh = (slug: string, ...pages: string[]) => pages.forEach((p) => revalidatePath(`/${slug}/${p}`));

export async function inviteStaffAction(slug: string, input: unknown) {
  const { ctx } = await getTenant(slug);
  const r = await admin.inviteStaff(ctx, input);
  if (r.ok) refresh(slug, "staff");
  return r;
}
export async function changeStaffRoleAction(slug: string, input: unknown) {
  const { ctx } = await getTenant(slug);
  const r = await admin.changeStaffRole(ctx, input);
  if (r.ok) refresh(slug, "staff");
  return r;
}
export async function setStaffBranchesAction(slug: string, input: unknown) {
  const { ctx } = await getTenant(slug);
  const r = await admin.setStaffBranches(ctx, input);
  if (r.ok) refresh(slug, "staff");
  return r;
}
export async function setStaffActiveAction(slug: string, input: unknown) {
  const { ctx } = await getTenant(slug);
  const r = await admin.setStaffActive(ctx, input);
  if (r.ok) refresh(slug, "staff");
  return r;
}
export async function revokeStaffInviteAction(slug: string, id: string) {
  const { ctx } = await getTenant(slug);
  const r = await admin.revokeStaffInvite(ctx, id);
  if (r.ok) refresh(slug, "staff");
  return r;
}

export async function saveBranchAction(slug: string, id: string | null, input: unknown) {
  const { ctx } = await getTenant(slug);
  const r = await admin.saveBranch(ctx, id, input);
  if (r.ok) refresh(slug, "branches", "inventory", "overview", "pos");
  return r;
}
export async function toggleBranchAction(slug: string, id: string, active: boolean) {
  const { ctx } = await getTenant(slug);
  const r = await admin.toggleBranch(ctx, id, active);
  if (r.ok) refresh(slug, "branches", "inventory", "overview", "pos");
  return r;
}

export async function saveBusinessSettingsAction(slug: string, input: unknown) {
  const { ctx } = await getTenant(slug);
  const r = await admin.saveBusinessSettings(ctx, input);
  if (r.ok) { for (const p of ["settings", "overview", "inventory", "pos", "payments", "reports"]) refresh(slug, p); }
  return r;
}
export async function saveTaxSettingsAction(slug: string, input: unknown) {
  const { ctx } = await getTenant(slug);
  const r = await admin.saveTaxSettings(ctx, input);
  if (r.ok) refresh(slug, "settings", "pos");
  return r;
}
export async function saveProfileAction(slug: string, input: unknown) {
  const { ctx } = await getTenant(slug);
  const r = await admin.saveOwnProfile(ctx, input);
  if (r.ok) refresh(slug, "settings");
  return r;
}
export async function changePasswordAction(slug: string, input: unknown) {
  const { ctx } = await getTenant(slug);
  const session = await getCurrentSession();
  if (!session) return fail("Your session has ended. Sign in again.");
  return admin.changeOwnPassword(ctx, session.id, input);
}
