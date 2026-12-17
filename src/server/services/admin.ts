import "server-only";
import { env } from "@/lib/env";
import { defaultBrand } from "@/config/brand";
import { roleLabels } from "@/config/roles";
import { toMinor, type Minor } from "@/lib/money";
import type { Role } from "@/generated/prisma/enums";
import { getEmailProvider } from "@/server/adapters";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { outletLimitMessage } from "./plan-limits";
import { AccessError, assertCan, type TenantContext } from "@/server/auth/permissions";
import { generateToken, hashInviteToken } from "@/server/auth/tokens";
import { dashboardRepository } from "@/server/repositories/dashboard";
import * as branchesRepo from "@/server/repositories/branches";
import { InventoryError } from "@/server/repositories/inventory";
import * as settingsRepo from "@/server/repositories/settings";
import * as staffRepo from "@/server/repositories/staff";
import { branchAccessSchema, branchFormSchema, businessSettingsSchema, canAssignRole, canManageRole, changePasswordSchema, changeRoleSchema, inviteStaffSchema, membershipStatusSchema, profileSchema, taxSettingsSchema, type InvitableRole } from "@/server/validation/admin";
import { entityIdSchema } from "@/server/validation/directory";
import { zodFieldErrors } from "@/server/validation/errors";
import { fail } from "./result";
import { run } from "./run";

const minor = (v: unknown): Minor => toMinor(String(v ?? "0"));
const invalid = (e: import("zod").ZodError) => fail("Please check the highlighted fields.", { fieldErrors: zodFieldErrors(e) });

/* ───────────── staff ───────────── */

export type StaffMember = {
  id: string; name: string; email: string; role: Role; status: "ACTIVE" | "INVITED" | "SUSPENDED"; branchIds: string[];
  lastLogin: string | null; isSelf: boolean; manageable: boolean; assignableRoles: InvitableRole[];
};
export type StaffInvite = { id: string; email: string; role: Role; branch: string | null; expiresAt: string };

export async function getStaffPage(ctx: TenantContext) {
  assertCan(ctx, "staff.manage");
  const [members, invites, branches] = await Promise.all([staffRepo.listMembers(ctx.businessId), staffRepo.listPendingInvitations(ctx.businessId), dashboardRepository.branches(ctx.businessId, null)]);
  const branchName = new Map(branches.map((b) => [b.id, b.name]));
  const assignable = (["ADMIN", "MANAGER", "FINANCE", "CASHIER"] as const).filter((r) => canAssignRole(ctx.role, r));
  const rows: StaffMember[] = members.map((m) => ({
    id: m.id, name: `${m.user.firstName} ${m.user.lastName}`.trim(), email: m.user.email, role: m.role, status: m.status, branchIds: m.branches.map((b) => b.branchId),
    lastLogin: m.user.lastLoginAt?.toISOString() ?? null, isSelf: m.userId === ctx.userId, manageable: m.userId !== ctx.userId && canManageRole(ctx.role, m.role), assignableRoles: [...assignable],
  }));
  const pending: StaffInvite[] = invites.map((i) => ({ id: i.id, email: i.email, role: i.role, branch: i.branchId ? (branchName.get(i.branchId) ?? null) : null, expiresAt: i.expiresAt.toISOString() }));
  return { rows, pending, branches, assignableRoles: [...assignable] };
}

export const inviteStaff = (ctx: TenantContext, input: unknown) =>
  run<object>(async () => {
    assertCan(ctx, "staff.manage");
    const parsed = inviteStaffSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const d = parsed.data;
    if (!canAssignRole(ctx.role, d.role)) return fail("Only the owner can invite administrators.");
    const token = generateToken();
    await staffRepo.createInvitation({ businessId: ctx.businessId, invitedById: ctx.userId, email: d.email, role: d.role, branchId: d.branchId, tokenHash: hashInviteToken(token, env().SESSION_SECRET) });
    try {
      await getEmailProvider().send({
        businessId: ctx.businessId, to: d.email, kind: "STAFF_INVITE",
        subject: `You have been invited to join a team on ${defaultBrand.name}`,
        body: `You have been invited as ${roleLabels[d.role]}.\n\nCreate an account with this email address at ${env().APP_URL}/sign-up and verify it. You will be added to the business automatically.\n\nThe invitation expires in 7 days.`,
      });
    } catch (e) {
      console.error("invitation email failed", e);
    }
    return { ok: true as const };
  });

/** Loads the target and applies the hierarchy rules shared by every staff change. */
async function manageable(ctx: TenantContext, membershipId: string) {
  const target = await staffRepo.getMembership(ctx.businessId, membershipId);
  if (!target) throw new InventoryError("That team member was not found.");
  if (target.userId === ctx.userId) throw new InventoryError("You cannot change your own access. Ask another administrator.");
  if (!canManageRole(ctx.role, target.role)) throw new InventoryError("You do not have enough access to change this person.");
  return target;
}

export const changeStaffRole = (ctx: TenantContext, input: unknown) =>
  run<object>(async () => {
    assertCan(ctx, "staff.manage");
    const parsed = changeRoleSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    await manageable(ctx, parsed.data.membershipId);
    if (!canAssignRole(ctx.role, parsed.data.role)) return fail("Only the owner can make someone an administrator.");
    await staffRepo.changeMemberRole(ctx.businessId, ctx.userId, parsed.data.membershipId, parsed.data.role);
    return { ok: true as const };
  });

export const setStaffBranches = (ctx: TenantContext, input: unknown) =>
  run<object>(async () => {
    assertCan(ctx, "staff.manage");
    const parsed = branchAccessSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    await manageable(ctx, parsed.data.membershipId);
    await staffRepo.setBranchAccess(ctx.businessId, ctx.userId, parsed.data.membershipId, parsed.data.branchIds);
    return { ok: true as const };
  });

export const setStaffActive = (ctx: TenantContext, input: unknown) =>
  run<object>(async () => {
    assertCan(ctx, "staff.manage");
    const parsed = membershipStatusSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    await manageable(ctx, parsed.data.membershipId);
    await staffRepo.setMemberActive(ctx.businessId, ctx.userId, parsed.data.membershipId, parsed.data.active);
    return { ok: true as const };
  });

export const revokeStaffInvite = (ctx: TenantContext, id: unknown) =>
  run<object>(async () => {
    assertCan(ctx, "staff.manage");
    const parsed = entityIdSchema.safeParse(id);
    if (!parsed.success) return fail("That invitation could not be found.");
    await staffRepo.revokeInvitation(ctx.businessId, ctx.userId, parsed.data);
    return { ok: true as const };
  });

/* ───────────── branches ───────────── */

export type BranchAdminView = {
  id: string; name: string; code: string; city: string | null; state: string | null; address: string | null; phone: string | null;
  isHeadquarters: boolean; isActive: boolean; units: number; stockValue: Minor; sales: Minor; staff: number;
};

export async function getBranchesPage(ctx: TenantContext): Promise<BranchAdminView[]> {
  assertCan(ctx, "branches.manage");
  const rows = await branchesRepo.listBranchesAdmin(ctx.businessId, new Date(Date.now() - 30 * 86_400_000));
  return rows.map((b) => ({ ...b, units: Number(b.units), staff: Number(b.staff), stockValue: minor(b.stockValue), sales: minor(b.sales) }));
}

export const saveBranch = (ctx: TenantContext, id: string | null, input: unknown) =>
  run<object>(async () => {
    assertCan(ctx, "branches.manage");
    const parsed = branchFormSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    if (!id) {
      const limit = await outletLimitMessage(ctx.businessId);
      if (limit) return fail(limit);
    }
    if (id) await branchesRepo.updateBranch(ctx.businessId, ctx.userId, id, parsed.data);
    else await branchesRepo.createBranch(ctx.businessId, ctx.userId, parsed.data);
    return { ok: true as const };
  });

export const toggleBranch = (ctx: TenantContext, id: unknown, active: boolean) =>
  run<object>(async () => {
    assertCan(ctx, "branches.manage");
    const parsed = entityIdSchema.safeParse(id);
    if (!parsed.success) return fail("That branch could not be found.");
    if (active) {
      const limit = await outletLimitMessage(ctx.businessId);
      if (limit) return fail(limit);
    }
    await branchesRepo.setBranchActive(ctx.businessId, ctx.userId, parsed.data, active);
    return { ok: true as const };
  });

/* ───────────── settings ───────────── */

export async function getSettingsPage(ctx: TenantContext) {
  assertCan(ctx, "settings.manage");
  const [business, profile, traded] = await Promise.all([settingsRepo.getBusinessSettings(ctx.businessId), settingsRepo.getProfile(ctx.userId), settingsRepo.hasOrders(ctx.businessId)]);
  if (!business || !profile) throw new InventoryError("Settings could not be loaded.");
  return { business: { ...business, taxRate: business.taxRate.toString() }, profile, currencyLocked: traded };
}

export async function getProfileSettings(ctx: TenantContext) {
  const profile = await settingsRepo.getProfile(ctx.userId);
  if (!profile) throw new InventoryError("Profile could not be loaded.");
  return profile;
}

export const saveBusinessSettings = (ctx: TenantContext, input: unknown) =>
  run<object>(async () => {
    assertCan(ctx, "settings.manage");
    const parsed = businessSettingsSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    await settingsRepo.updateBusiness(ctx.businessId, ctx.userId, parsed.data);
    return { ok: true as const };
  });

export const saveTaxSettings = (ctx: TenantContext, input: unknown) =>
  run<object>(async () => {
    assertCan(ctx, "settings.manage");
    const parsed = taxSettingsSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    await settingsRepo.updateTax(ctx.businessId, ctx.userId, parsed.data);
    return { ok: true as const };
  });

/** Any signed-in member may edit their own name and phone. */
export const saveOwnProfile = (ctx: TenantContext, input: unknown) =>
  run<object>(async () => {
    const parsed = profileSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    await settingsRepo.updateProfile(ctx.userId, parsed.data);
    return { ok: true as const };
  });

export const changeOwnPassword = (ctx: TenantContext, sessionId: string, input: unknown) =>
  run<object>(async () => {
    const parsed = changePasswordSchema.safeParse(input);
    if (!parsed.success) return invalid(parsed.error);
    const hash = await settingsRepo.getPasswordHash(ctx.userId);
    if (!hash || !(await verifyPassword(hash, parsed.data.currentPassword))) return fail("Your current password is not correct.", { fieldErrors: { currentPassword: "Not correct" } });
    await settingsRepo.setPassword(ctx.userId, await hashPassword(parsed.data.newPassword), sessionId);
    return { ok: true as const };
  });

export { AccessError };
