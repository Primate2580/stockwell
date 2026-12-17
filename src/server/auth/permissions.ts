import type { Role } from "@/generated/prisma/enums";

/** What a signed-in member is allowed to touch. Resolved on the server for every request. */
export type TenantContext = {
  userId: string;
  businessId: string;
  role: Role;
  /** null = member may use every branch; otherwise only these branch ids. */
  branchIds: string[] | null;
};

export const PERMISSIONS = [
  "dashboard.view",
  "pos.sell",
  "pos.refund",
  "orders.view",
  "orders.manage",
  "products.view",
  "products.manage",
  "inventory.adjust",
  "inventory.transfer",
  "inventory.import",
  "customers.view",
  "customers.manage",
  "suppliers.manage",
  "purchasing.manage",
  "expenses.manage",
  "payments.view",
  "payouts.manage",
  "reports.view",
  "staff.manage",
  "branches.manage",
  "settings.manage",
  "pos.history",
  "pos.customers",
  "paper.view",
  "paper.count",
  "paper.manage",
  "messages.send",
  "support.use",
  "billing.manage",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const all = new Set<Permission>(PERMISSIONS);

const manager: Permission[] = [
  "dashboard.view", "pos.sell", "pos.refund", "orders.view", "orders.manage",
  "products.view", "products.manage", "inventory.adjust", "inventory.transfer", "inventory.import",
  "customers.view", "customers.manage", "suppliers.manage", "purchasing.manage", "reports.view",
  "pos.history", "pos.customers", "paper.view", "paper.count", "paper.manage", "messages.send", "support.use",
];

// Sales rep / cashier / front desk: the till only (in a printing press: counting paper only).
// pos.history and pos.customers exist so the till works without opening any other page.
const cashier: Permission[] = ["pos.sell", "pos.history", "pos.customers", "paper.view", "paper.count"];

const finance: Permission[] = [
  "dashboard.view", "orders.view", "products.view", "customers.view",
  "expenses.manage", "payments.view", "payouts.manage", "reports.view",
];

export const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  OWNER: all,
  ADMIN: new Set(PERMISSIONS.filter((p) => p !== "billing.manage")),
  MANAGER: new Set(manager),
  CASHIER: new Set(cashier),
  FINANCE: new Set(finance),
};

export class AccessError extends Error {
  constructor(message = "You do not have access to this resource.") {
    super(message);
    this.name = "AccessError";
  }
}

export function can(ctx: TenantContext, permission: Permission): boolean {
  return ROLE_PERMISSIONS[ctx.role].has(permission);
}

export function assertCan(ctx: TenantContext, permission: Permission): void {
  if (!can(ctx, permission)) throw new AccessError();
}

export function canUseBranch(ctx: TenantContext, branchId: string): boolean {
  return ctx.branchIds === null || ctx.branchIds.includes(branchId);
}

export function assertBranch(ctx: TenantContext, branchId: string): void {
  if (!canUseBranch(ctx, branchId)) throw new AccessError("You do not have access to this branch.");
}
