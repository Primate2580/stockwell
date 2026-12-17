import "server-only";
import { db } from "@/lib/db";
import type { BusinessType, OnboardingTaskKey, Role } from "@/generated/prisma/enums";
import { TRIAL_DAYS } from "@/config/plans";
import { RESERVED_SLUGS, slugify } from "@/lib/slug";

export type NewBusinessData = {
  ownerId: string;
  business: {
    name: string;
    registrationNumber: string | null;
    businessType: BusinessType;
    country: string;
    currency: string;
    timezone: string;
    taxName: string;
    taxRate: number;
  };
  branch: { name: string; code: string; city: string; state: string | null };
  invites: { email: string; role: Role; tokenHash: string }[];
  products: { name: string; sku: string; price: string; stock: number }[];
  papers: { gsm: number; size: string; reams: number; lowAt: number }[];
  tasks: Record<OnboardingTaskKey, boolean>;
  ipAddress: string | null;
};

const ALL_TASKS: OnboardingTaskKey[] = ["BUSINESS_PROFILE", "BRANCH_AND_STAFF", "INITIAL_INVENTORY", "BANK_ACCOUNT", "KYC_VERIFICATION", "TEST_PAYMENT"];
const INVITE_TTL_MS = 7 * 86_400_000;

export const onboardingRepository = {
  /**
   * Creates the business, its first branch, the owner's membership, the checklist, invitations
   * and starter inventory in ONE transaction: either everything exists afterwards or nothing does.
   */
  createBusinessWithSetup: (data: NewBusinessData) =>
    db.$transaction(async (tx) => {
      const now = new Date();

      // Unique slug: kora-apparel-ltd, kora-apparel-ltd-2, ...
      const base = slugify(data.business.name);
      let slug = RESERVED_SLUGS.has(base) ? `${base}-co` : base;
      for (let n = 2; RESERVED_SLUGS.has(slug) || (await tx.business.findUnique({ where: { slug }, select: { id: true } })); n++) slug = `${base}-${n}`.slice(0, 56);

      const business = await tx.business.create({
        data: { ...data.business, slug, onboardingDoneAt: now },
        select: { id: true, slug: true },
      });
      const businessId = business.id;

      await tx.membership.create({ data: { userId: data.ownerId, businessId, role: "OWNER", status: "ACTIVE" }, select: { id: true } });

      const branch = await tx.branch.create({
        data: { businessId, ...data.branch, isHeadquarters: true },
        select: { id: true },
      });

      await tx.onboardingTask.createMany({
        data: ALL_TASKS.map((key) => ({ businessId, key, completedAt: data.tasks[key] ? now : null })),
      });

      for (const invite of data.invites) {
        await tx.invitation.create({
          data: {
            businessId, email: invite.email, role: invite.role, tokenHash: invite.tokenHash,
            invitedById: data.ownerId, expiresAt: new Date(now.getTime() + INVITE_TTL_MS),
          },
          select: { id: true },
        });
      }

      await tx.subscription.create({ data: { businessId, plan: "GROWTH", status: "TRIAL", currentPeriodEnd: new Date(now.getTime() + TRIAL_DAYS * 86_400_000) } });

      for (const p of data.papers) {
        const paper = await tx.paperStock.create({ data: { businessId, branchId: branch.id, ...p }, select: { id: true } });
        await tx.paperMovement.create({ data: { businessId, paperId: paper.id, type: "OPENING", delta: p.reams, after: p.reams, createdById: data.ownerId } });
      }

      if (data.products.length > 0) {
        const category = await tx.category.create({ data: { businessId, name: "General", slug: "general" }, select: { id: true } });
        for (const p of data.products) {
          const product = await tx.product.create({ data: { businessId, name: p.name, categoryId: category.id }, select: { id: true } });
          const variant = await tx.productVariant.create({
            data: { businessId, productId: product.id, sku: p.sku, costPrice: "0", sellingPrice: p.price, isDefault: true },
            select: { id: true },
          });
          await tx.stockLevel.create({ data: { businessId, branchId: branch.id, variantId: variant.id, quantity: p.stock } });
          if (p.stock > 0) {
            await tx.stockMovement.create({
              data: {
                businessId, branchId: branch.id, variantId: variant.id, type: "OPENING",
                quantityDelta: p.stock, quantityAfter: p.stock, reason: "Opening stock (onboarding)",
                referenceType: "ONBOARDING", createdById: data.ownerId,
              },
            });
          }
        }
      }

      await tx.auditLog.create({
        data: {
          businessId, actorId: data.ownerId, action: "business.created", entityType: "Business", entityId: businessId,
          ipAddress: data.ipAddress,
          metadata: { invites: data.invites.length, products: data.products.length },
        },
      });

      return { businessId, slug: business.slug, branchId: branch.id };
    }),

  /** Does this user already belong to a business? Used to make a double submit harmless. */
  firstActiveBusinessSlug: async (userId: string): Promise<string | null> => {
    const m = await db.membership.findFirst({ where: { userId, status: "ACTIVE" }, orderBy: { createdAt: "asc" }, select: { business: { select: { slug: true } } } });
    return m?.business.slug ?? null;
  },

  /** Checklist data for the "Get started" page. Always scoped by businessId. */
  getChecklist: async (businessId: string) => {
    const [tasks, business, branch, pendingInvites, productCount, paperCount] = await Promise.all([
      db.onboardingTask.findMany({ where: { businessId }, select: { key: true, completedAt: true } }),
      db.business.findUnique({ where: { id: businessId }, select: { name: true, businessType: true, country: true, currency: true } }),
      db.branch.findFirst({ where: { businessId, isHeadquarters: true }, select: { name: true } }),
      db.invitation.count({ where: { businessId } }),
      db.product.count({ where: { businessId, archivedAt: null } }),
      db.paperStock.count({ where: { businessId, isActive: true } }),
    ]);
    return { tasks, business, branchName: branch?.name ?? null, inviteCount: pendingInvites, productCount, paperCount };
  },
};
