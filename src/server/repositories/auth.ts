import "server-only";
import { db } from "@/lib/db";
import type { VerificationPurpose } from "@/generated/prisma/enums";

export type SessionUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  emailVerifiedAt: Date | null;
  platformRole: import("@/generated/prisma/enums").PlatformRole | null;
};

const sessionUserSelect = { platformRole: true, id: true, email: true, firstName: true, lastName: true, phone: true, emailVerifiedAt: true } as const;

export const userRepository = {
  /** Includes passwordHash: only the auth service may use this. */
  findByEmail: (email: string) => db.user.findUnique({ where: { email } }),

  create: (data: { email: string; passwordHash: string; firstName: string; lastName: string; phone: string }) =>
    db.user.create({ data, select: sessionUserSelect }),

  recordLogin: (id: string) => db.user.update({ where: { id }, data: { lastLoginAt: new Date() }, select: { id: true } }),
};

export const sessionRepository = {
  create: (data: { userId: string; tokenHash: string; expiresAt: Date; userAgent: string | null; ipAddress: string | null }) =>
    db.session.create({ data, select: { id: true } }),

  findByTokenHash: async (tokenHash: string) => {
    const row = await db.session.findUnique({
      where: { tokenHash },
      select: { id: true, expiresAt: true, lastUsedAt: true, user: { select: sessionUserSelect } },
    });
    return row;
  },

  touch: (id: string) => db.session.update({ where: { id }, data: { lastUsedAt: new Date() }, select: { id: true } }),

  deleteByTokenHash: (tokenHash: string) => db.session.deleteMany({ where: { tokenHash } }),

  deleteAllForUser: (userId: string) => db.session.deleteMany({ where: { userId } }),

  deleteExpired: () => db.session.deleteMany({ where: { expiresAt: { lt: new Date() } } }),
};

export const codeRepository = {
  /** Replaces any unused code for this user and purpose with a fresh one. */
  issue: (userId: string, purpose: VerificationPurpose, codeHash: string, expiresAt: Date) =>
    db.$transaction([
      db.verificationCode.updateMany({ where: { userId, purpose, consumedAt: null }, data: { consumedAt: new Date() } }),
      db.verificationCode.create({ data: { userId, purpose, codeHash, expiresAt }, select: { id: true } }),
    ]),

  latestCreatedAt: async (userId: string, purpose: VerificationPurpose): Promise<Date | null> => {
    const row = await db.verificationCode.findFirst({ where: { userId, purpose }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
    return row?.createdAt ?? null;
  },

  latestActive: (userId: string, purpose: VerificationPurpose) =>
    db.verificationCode.findFirst({ where: { userId, purpose, consumedAt: null }, orderBy: { createdAt: "desc" } }),

  discard: (userId: string, purpose: VerificationPurpose) => db.verificationCode.deleteMany({ where: { userId, purpose, consumedAt: null } }),

  recordFailedAttempt: (id: string) => db.verificationCode.update({ where: { id }, data: { attempts: { increment: 1 } }, select: { id: true } }),
};

export const accountRepository = {
  /** Marks the code used, verifies the email, and turns pending invitations for that email into memberships, atomically. */
  completeEmailVerification: (args: { codeId: string; userId: string; email: string }) =>
    db.$transaction(async (tx) => {
      const now = new Date();
      await tx.verificationCode.update({ where: { id: args.codeId }, data: { consumedAt: now } });
      await tx.user.update({ where: { id: args.userId }, data: { emailVerifiedAt: now } });

      const invites = await tx.invitation.findMany({
        where: { email: args.email, status: "PENDING", expiresAt: { gt: now } },
        select: { id: true, businessId: true, role: true, branchId: true },
      });
      for (const invite of invites) {
        const existing = await tx.membership.findUnique({
          where: { userId_businessId: { userId: args.userId, businessId: invite.businessId } },
          select: { id: true },
        });
        if (!existing) {
          const membership = await tx.membership.create({
            data: { userId: args.userId, businessId: invite.businessId, role: invite.role, status: "ACTIVE" },
            select: { id: true },
          });
          if (invite.branchId) {
            await tx.membershipBranch.create({ data: { membershipId: membership.id, branchId: invite.branchId, businessId: invite.businessId } });
          }
          await tx.auditLog.create({
            data: { businessId: invite.businessId, actorId: args.userId, action: "invitation.accepted", entityType: "Membership", entityId: membership.id, metadata: { role: invite.role } },
          });
        }
        await tx.invitation.update({ where: { id: invite.id }, data: { status: "ACCEPTED", acceptedAt: now } });
      }
      return { acceptedInvitations: invites.length };
    }),

  /** Sets the new password, burns the code, signs the user out everywhere, and confirms the email they just proved they own. */
  completePasswordReset: (args: { codeId: string; userId: string; passwordHash: string }) =>
    db.$transaction([
      db.verificationCode.update({ where: { id: args.codeId }, data: { consumedAt: new Date() }, select: { id: true } }),
      db.user.update({ where: { id: args.userId }, data: { passwordHash: args.passwordHash }, select: { id: true } }),
      db.session.deleteMany({ where: { userId: args.userId } }),
    ]),

  markEmailVerifiedIfNeeded: (userId: string) =>
    db.user.updateMany({ where: { id: userId, emailVerifiedAt: null }, data: { emailVerifiedAt: new Date() } }),
};

export const membershipRepository = {
  isPlatformStaff: async (userId: string) => !!(await db.user.findFirst({ where: { id: userId, platformRole: { not: null } }, select: { id: true } })),

  listActiveForUser: (userId: string) =>
    db.membership.findMany({
      where: { userId, status: "ACTIVE" },
      orderBy: { createdAt: "asc" },
      select: { id: true, role: true, business: { select: { id: true, slug: true, name: true, businessType: true } } },
    }),

  findActiveBySlug: (userId: string, slug: string) =>
    db.membership.findFirst({
      where: { userId, status: "ACTIVE", business: { slug } },
      select: {
        role: true,
        branches: { select: { branchId: true } },
        business: {
          select: { id: true, name: true, slug: true, country: true, currency: true, timezone: true, brandName: true, onboardingDoneAt: true,
            businessType: true, suspendedAt: true, subscription: { select: { plan: true, status: true, currentPeriodEnd: true } },
          },
        },
      },
    }),
};
