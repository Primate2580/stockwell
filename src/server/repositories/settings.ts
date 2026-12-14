import "server-only";
import { db } from "@/lib/db";
import type { BusinessSettingsInput, ProfileInput, TaxSettingsInput } from "@/server/validation/admin";
import { InventoryError } from "./inventory";

export const getBusinessSettings = (businessId: string) =>
  db.business.findUnique({
    where: { id: businessId },
    select: { name: true, brandName: true, registrationNumber: true, businessType: true, country: true, currency: true, timezone: true, taxName: true, taxRate: true, taxInclusive: true, receiptFooter: true },
  });

export const getProfile = (userId: string) => db.user.findUnique({ where: { id: userId }, select: { firstName: true, lastName: true, phone: true, email: true } });

export const updateBusiness = (businessId: string, userId: string, d: BusinessSettingsInput) =>
  db.$transaction(async (tx) => {
    const current = await tx.business.findUniqueOrThrow({ where: { id: businessId }, select: { currency: true } });
    if (current.currency !== d.currency) {
      // Past sales and stock values are stored in the old currency, so it cannot change once the business has traded.
      if ((await tx.order.count({ where: { businessId } })) > 0) throw new InventoryError("The currency cannot be changed after the first sale, because past records would no longer add up.");
    }
    await tx.business.update({
      where: { id: businessId },
      data: { name: d.name, brandName: d.brandName || null, registrationNumber: d.registrationNumber || null, businessType: d.businessType, country: d.country, currency: d.currency, timezone: d.timezone },
      select: { id: true },
    });
    await tx.auditLog.create({ data: { businessId, actorId: userId, action: "settings.business_updated", entityType: "Business", entityId: businessId } });
  });

export const updateTax = (businessId: string, userId: string, d: TaxSettingsInput) =>
  db.$transaction(async (tx) => {
    await tx.business.update({ where: { id: businessId }, data: { taxName: d.taxName, taxRate: d.taxRate, taxInclusive: d.taxInclusive, receiptFooter: d.receiptFooter || null }, select: { id: true } });
    await tx.auditLog.create({ data: { businessId, actorId: userId, action: "settings.tax_updated", entityType: "Business", entityId: businessId, metadata: { taxRate: d.taxRate, inclusive: d.taxInclusive } } });
  });

export const updateProfile = (userId: string, d: ProfileInput) =>
  db.user.update({ where: { id: userId }, data: { firstName: d.firstName, lastName: d.lastName, phone: d.phone || null }, select: { id: true } });

export const getPasswordHash = async (userId: string) => (await db.user.findUnique({ where: { id: userId }, select: { passwordHash: true } }))?.passwordHash ?? null;

/** Sets the new password and signs the user out everywhere else; the current session stays. */
export const setPassword = (userId: string, passwordHash: string, keepSessionId: string) =>
  db.$transaction([
    db.user.update({ where: { id: userId }, data: { passwordHash }, select: { id: true } }),
    db.session.deleteMany({ where: { userId, id: { not: keepSessionId } } }),
  ]);

export const hasOrders = async (businessId: string): Promise<boolean> => (await db.order.findFirst({ where: { businessId }, select: { id: true } })) !== null;
