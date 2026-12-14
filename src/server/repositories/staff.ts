import "server-only";
import { db } from "@/lib/db";
import type { Role } from "@/generated/prisma/enums";
import { InventoryError } from "./inventory";

const INVITE_TTL_MS = 7 * 86_400_000;

export const listMembers = (businessId: string) =>
  db.membership.findMany({
    where: { businessId },
    orderBy: [{ createdAt: "asc" }],
    select: {
      id: true, role: true, status: true, userId: true, createdAt: true,
      user: { select: { firstName: true, lastName: true, email: true, lastLoginAt: true } },
      branches: { select: { branchId: true } },
    },
  });

export const listPendingInvitations = (businessId: string) =>
  db.invitation.findMany({
    where: { businessId, status: "PENDING", expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
    select: { id: true, email: true, role: true, branchId: true, expiresAt: true, createdAt: true },
  });

export const getMembership = (businessId: string, id: string) =>
  db.membership.findFirst({ where: { id, businessId }, select: { id: true, role: true, status: true, userId: true } });

export const createInvitation = (a: { businessId: string; invitedById: string; email: string; role: Role; branchId: string; tokenHash: string }) =>
  db.$transaction(async (tx) => {
    if (a.branchId && !(await tx.branch.findFirst({ where: { id: a.branchId, businessId: a.businessId, isActive: true }, select: { id: true } }))) throw new InventoryError("That branch was not found.");
    const existingUser = await tx.user.findUnique({ where: { email: a.email }, select: { id: true } });
    if (existingUser && (await tx.membership.findFirst({ where: { userId: existingUser.id, businessId: a.businessId }, select: { id: true } }))) {
      throw new InventoryError("That person already belongs to this business.");
    }
    if (await tx.invitation.findFirst({ where: { businessId: a.businessId, email: a.email, status: "PENDING", expiresAt: { gt: new Date() } }, select: { id: true } })) {
      throw new InventoryError("That email already has a pending invitation. Revoke it first to send a new one.");
    }
    const inv = await tx.invitation.create({
      data: { businessId: a.businessId, email: a.email, role: a.role, branchId: a.branchId || null, tokenHash: a.tokenHash, invitedById: a.invitedById, expiresAt: new Date(Date.now() + INVITE_TTL_MS) },
      select: { id: true },
    });
    await tx.auditLog.create({ data: { businessId: a.businessId, actorId: a.invitedById, action: "staff.invited", entityType: "Invitation", entityId: inv.id, metadata: { email: a.email, role: a.role } } });
  });

export const revokeInvitation = (businessId: string, actorId: string, id: string) =>
  db.$transaction(async (tx) => {
    const r = await tx.invitation.updateMany({ where: { id, businessId, status: "PENDING" }, data: { status: "REVOKED" } });
    if (r.count === 0) throw new InventoryError("That invitation is no longer pending.");
    await tx.auditLog.create({ data: { businessId, actorId, action: "staff.invitation_revoked", entityType: "Invitation", entityId: id } });
  });

export const changeMemberRole = (businessId: string, actorId: string, membershipId: string, role: Role) =>
  db.$transaction(async (tx) => {
    const r = await tx.membership.updateMany({ where: { id: membershipId, businessId, role: { not: "OWNER" } }, data: { role } });
    if (r.count === 0) throw new InventoryError("That team member was not found.");
    await tx.auditLog.create({ data: { businessId, actorId, action: "staff.role_changed", entityType: "Membership", entityId: membershipId, metadata: { role } } });
  });

export const setBranchAccess = (businessId: string, actorId: string, membershipId: string, branchIds: string[]) =>
  db.$transaction(async (tx) => {
    const unique = [...new Set(branchIds)];
    if (unique.length > 0) {
      const found = await tx.branch.count({ where: { id: { in: unique }, businessId, isActive: true } });
      if (found !== unique.length) throw new InventoryError("One of the branches was not found.");
    }
    if (!(await tx.membership.findFirst({ where: { id: membershipId, businessId }, select: { id: true } }))) throw new InventoryError("That team member was not found.");
    await tx.membershipBranch.deleteMany({ where: { membershipId, businessId } });
    if (unique.length > 0) await tx.membershipBranch.createMany({ data: unique.map((branchId) => ({ membershipId, branchId, businessId })) });
    await tx.auditLog.create({ data: { businessId, actorId, action: "staff.branch_access_changed", entityType: "Membership", entityId: membershipId, metadata: { branches: unique.length } } });
  });

export const setMemberActive = (businessId: string, actorId: string, membershipId: string, active: boolean) =>
  db.$transaction(async (tx) => {
    const r = await tx.membership.updateMany({ where: { id: membershipId, businessId, role: { not: "OWNER" } }, data: { status: active ? "ACTIVE" : "SUSPENDED" } });
    if (r.count === 0) throw new InventoryError("That team member was not found.");
    await tx.auditLog.create({ data: { businessId, actorId, action: active ? "staff.reactivated" : "staff.suspended", entityType: "Membership", entityId: membershipId } });
  });
