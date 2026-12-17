import {
  Archive, CreditCard, Headset, Mail, ScrollText, Bell, Building2, Banknote, BarChart3, CircleHelp, ClipboardList, Contact, LayoutDashboard,
  ReceiptText, Settings, Shapes, ShoppingBag, Truck, Users, Wallet, type LucideIcon,
} from "lucide-react";
import type { Permission } from "@/server/auth/permissions";

export type NavItem = {
  key: string;
  label: string;
  /** Path segment under the business, e.g. "inventory" -> /{business}/inventory */
  segment: string;
  icon: LucideIcon;
  /** Permission needed to see the item (enforced server-side on the page too). */
  permission?: Permission;
  /** Which kind of business shows the item. Omit for both. */
  kind?: "store" | "press";
};

/** Main navigation, in the order shown in the design. */
export const mainNav: NavItem[] = [
  { key: "paper", kind: "press", label: "Paper Stock", segment: "paper", icon: ScrollText, permission: "paper.view" },
  { key: "overview", kind: "store", label: "Overview", segment: "overview", icon: LayoutDashboard, permission: "dashboard.view" },
  { key: "pos", kind: "store", label: "Point of Sale", segment: "pos", icon: ReceiptText, permission: "pos.sell" },
  { key: "inventory", kind: "store", label: "Inventory", segment: "inventory", icon: Archive, permission: "products.view" },
  { key: "products", kind: "store", label: "Products", segment: "products", icon: ShoppingBag, permission: "products.view" },
  { key: "categories", kind: "store", label: "Categories", segment: "categories", icon: Shapes, permission: "products.view" },
  { key: "orders", kind: "store", label: "Orders", segment: "orders", icon: ClipboardList, permission: "orders.view" },
  { key: "customers", kind: "store", label: "Customers", segment: "customers", icon: Users, permission: "customers.view" },
  { key: "suppliers", label: "Suppliers", segment: "suppliers", icon: Truck, permission: "suppliers.manage" },
  { key: "expenses", label: "Expenses", segment: "expenses", icon: Banknote, permission: "expenses.manage" },
  { key: "payments", kind: "store", label: "Payments", segment: "payments", icon: Wallet, permission: "payments.view" },
  { key: "reports", kind: "store", label: "Reports & Analytics", segment: "reports", icon: BarChart3, permission: "reports.view" },
  { key: "staff", label: "Staff Management", segment: "staff", icon: Contact, permission: "staff.manage" },
  { key: "branches", label: "Branch Management", segment: "branches", icon: Building2, permission: "branches.manage" },
];

/** Secondary navigation, separated by a divider. */
export const secondaryNav: NavItem[] = [
  { key: "messages", label: "Messages", segment: "messages", icon: Mail, permission: "messages.send" },
  { key: "support", label: "Customer Service", segment: "support", icon: Headset, permission: "support.use" },
  { key: "billing", label: "Plan & Billing", segment: "billing", icon: CreditCard, permission: "billing.manage" },
  { key: "notifications", label: "Notifications", segment: "notifications", icon: Bell },
  { key: "settings", label: "Settings", segment: "settings", icon: Settings },
  { key: "help", label: "Help & Support", segment: "help", icon: CircleHelp },
];
