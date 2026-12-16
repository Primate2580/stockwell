import { formatMoney, toMinor } from "@/lib/money";
import { roleLabels } from "@/config/roles";
import type { Role } from "@/generated/prisma/enums";

export type ActivityKind = "payout" | "stock" | "purchase" | "staff" | "workspace" | "sale" | "other";

export type ActivityInput = {
  action: string;
  metadata: unknown;
  actorName: string | null;
  currency: string;
};

export type ActivityText = { kind: ActivityKind; title: string; detail: string | null };

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Turns an audit-log row into the sentence shown in "Recent business activities". Detail excludes the time. */
export function describeActivity({ action, metadata, actorName, currency }: ActivityInput): ActivityText {
  const m = (metadata && typeof metadata === "object" ? metadata : {}) as Record<string, unknown>;
  switch (action) {
    case "payout.settled": {
      const amount = num(m.amount);
      const bank = str(m.bank);
      return {
        kind: "payout",
        title: `${amount !== null ? formatMoney(toMinor(amount), { currency }) : "A"} payout settled${bank ? ` to ${bank}` : ""}`,
        detail: str(m.note),
      };
    }
    case "stock.low_alert": {
      const left = num(m.left);
      return { kind: "stock", title: `Low-stock alert: ${str(m.product) ?? "a product"}${left !== null ? ` (${left} left)` : ""}`, detail: str(m.branch) };
    }
    case "purchase_order.sent": {
      const approved = str(m.approvedBy);
      return {
        kind: "purchase",
        title: `Purchase order #${str(m.reference) ?? ""} sent${str(m.supplier) ? ` to ${str(m.supplier)}` : ""}`.replace("# ", ""),
        detail: approved ? `Approved by ${approved}` : null,
      };
    }
    case "invitation.accepted": {
      const raw = str(m.role);
      const role = raw && raw in roleLabels ? roleLabels[raw as Role] : raw;
      return { kind: "staff", title: `${str(m.name) ?? actorName ?? "A team member"} accepted ${role ? `${role} ` : ""}invite`, detail: str(m.branch) };
    }
    case "sale.completed": {
      const total = typeof m.total === "string" || typeof m.total === "number" ? toMinor(String(m.total)) : null;
      return { kind: "sale", title: `Sale completed${total !== null ? ` \u00b7 ${formatMoney(total, { currency })}` : ""}`, detail: actorName };
    }
    case "sale.refunded": {
      const amount = typeof m.amount === "string" || typeof m.amount === "number" ? toMinor(String(m.amount)) : null;
      return { kind: "sale", title: `Refund ${str(m.reference) ?? ""}${amount !== null ? ` \u00b7 ${formatMoney(amount, { currency })}` : ""}`.replace("Refund  ", "Refund "), detail: actorName };
    }
    case "sale.cancelled":
      return { kind: "sale", title: "Sale cancelled: payment failed", detail: actorName };
    case "stock.adjusted":
      return { kind: "stock", title: `Stock adjusted${num(m.before) !== null && num(m.after) !== null ? ` (${num(m.before)} \u2192 ${num(m.after)})` : ""}`, detail: actorName };
    case "stock.transferred":
      return { kind: "stock", title: `Stock transfer ${str(m.reference) ?? ""}${num(m.items) !== null ? ` \u00b7 ${num(m.items)} product${num(m.items) === 1 ? "" : "s"}` : ""}`.replace("transfer  ", "transfer "), detail: actorName };
    case "products.imported":
      return { kind: "stock", title: `${num(m.count) ?? "Several"} products imported from CSV`, detail: actorName };
    case "product.created":
      return { kind: "workspace", title: `Product added${str(m.name) ? `: ${str(m.name)}` : ""}`, detail: actorName };
    case "product.updated":
      return { kind: "workspace", title: "Product updated", detail: actorName };
    case "product.archived":
      return { kind: "workspace", title: `Product deleted${str(m.name) ? `: ${str(m.name)}` : ""}`, detail: actorName };
    case "category.created":
      return { kind: "workspace", title: `Category added${str(m.name) ? `: ${str(m.name)}` : ""}`, detail: actorName };
    case "category.renamed":
      return { kind: "workspace", title: `Category renamed${str(m.name) ? ` to ${str(m.name)}` : ""}`, detail: actorName };
    case "category.deleted":
      return { kind: "workspace", title: `Category deleted${str(m.name) ? `: ${str(m.name)}` : ""}`, detail: actorName };
    case "customer.created":
      return { kind: "workspace", title: `Customer added${str(m.name) ? `: ${str(m.name)}` : ""}`, detail: actorName };
    case "supplier.created":
      return { kind: "workspace", title: `Supplier added${str(m.name) ? `: ${str(m.name)}` : ""}`, detail: actorName };
    case "expense.created": {
      const amount = typeof m.amount === "string" || typeof m.amount === "number" ? toMinor(String(m.amount)) : null;
      return { kind: "workspace", title: `Expense recorded${str(m.category) ? `: ${str(m.category)}` : ""}${amount !== null ? ` \u00b7 ${formatMoney(amount, { currency })}` : ""}`, detail: actorName };
    }
    case "branch.created":
      return { kind: "workspace", title: `Branch added${str(m.name) ? `: ${str(m.name)}` : ""}`, detail: actorName };
    case "staff.invited": {
      const raw = str(m.role);
      const role = raw && raw in roleLabels ? roleLabels[raw as Role] : raw;
      return { kind: "staff", title: `${str(m.email) ?? "Someone"} invited${role ? ` as ${role}` : ""}`, detail: actorName ? `By ${actorName}` : null };
    }
    case "staff.role_changed":
      return { kind: "staff", title: "A team member's role was changed", detail: actorName };
    case "staff.suspended":
    case "staff.reactivated":
      return { kind: "staff", title: action === "staff.suspended" ? "A team member was suspended" : "A team member was restored", detail: actorName };
    case "business.created":
      return { kind: "workspace", title: "Workspace created", detail: actorName ? `By ${actorName}` : null };
    default: {
      const pretty = action.replace(/[._]/g, " ").replace(/^\w/, (c) => c.toUpperCase());
      return { kind: "other", title: pretty, detail: actorName };
    }
  }
}
