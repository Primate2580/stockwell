import type { Role } from "@/generated/prisma/enums";

/** Display names for roles. The enum value is what the database and permission matrix use. */
export const roleLabels: Record<Role, string> = {
  OWNER: "Owner",
  ADMIN: "Administrator",
  MANAGER: "Store Manager",
  CASHIER: "Cashier / Sales Rep",
  FINANCE: "Finance Controller",
};
