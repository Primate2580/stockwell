import "server-only";
import { db } from "@/lib/db";

export const contactRepository = {
  create: (data: { fullName: string; email: string; businessInfo: string; message: string | null; ipAddress: string | null; userAgent: string | null }) =>
    db.contactRequest.create({ data, select: { id: true } }),

  countSince: (since: Date, where: { email?: string; ipAddress?: string }) =>
    db.contactRequest.count({ where: { createdAt: { gte: since }, ...where } }),
};
