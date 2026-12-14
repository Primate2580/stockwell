import {
  Archive, Bell, Building2, Banknote, BarChart3, CircleHelp, ClipboardList, Contact, LayoutDashboard,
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
};

/** Main navigation, in the order shown in the design. */
export const mainNav: NavItem[] = [
  { key: "overview", label: "Overview", segment: "overview", icon: LayoutDashboard, permission: "dashboard.view" },
  { key: "pos", label: "Point of Sale", segment: "pos", icon: ReceiptText, permission: "pos.sell" },
  { key: "inventory", label: "Inventory", segment: "inventory", icon: Archive, permission: "products.view" },
  { key: "products", label: "Products", segment: "products", icon: ShoppingBag, permission: "products.view" },
  { key: "categories", label: "Categories", segment: "categories", icon: Shapes, permission: "products.view" },
  { key: "orders", label: "Orders", segment: "orders", icon: ClipboardList, permission: "orders.view" },
  { key: "customers", label: "Customers", segment: "customers", icon: Users, permission: "customers.view" },
  { key: "suppliers", label: "Suppliers", segment: "suppliers", icon: Truck, permission: "suppliers.manage" },
  { key: "expenses", label: "Expenses", segment: "expenses", icon: Banknote, permission: "expenses.manage" },
  { key: "payments", label: "Payments", segment: "payments", icon: Wallet, permission: "payments.view" },
  { key: "reports", label: "Reports & Analytics", segment: "reports", icon: BarChart3, permission: "reports.view" },
  { key: "staff", label: "Staff Management", segment: "staff", icon: Contact, permission: "staff.manage" },
  { key: "branches", label: "Branch Management", segment: "branches", icon: Building2, permission: "branches.manage" },
];

/** Secondary navigation, separated by a divider. */
export const secondaryNav: NavItem[] = [
  { key: "notifications", label: "Notifications", segment: "notifications", icon: Bell },
  { key: "settings", label: "Settings", segment: "settings", icon: Settings, permission: "settings.manage" },
  { key: "help", label: "Help & Support", segment: "help", icon: CircleHelp },
];
