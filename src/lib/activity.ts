import { formatMoney, toMinor } from "@/lib/money";
import { roleLabels } from "@/config/roles";
import type { Role } from "@/generated/prisma/enums";

export type ActivityKind = "payout" | "stock" | "purchase" | "staff" | "workspace" | "other";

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
    case "business.created":
      return { kind: "workspace", title: "Workspace created", detail: actorName ? `By ${actorName}` : null };
    default: {
      const pretty = action.replace(/[._]/g, " ").replace(/^\w/, (c) => c.toUpperCase());
      return { kind: "other", title: pretty, detail: actorName };
    }
  }
}
