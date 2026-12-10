/**
 * All copy for the public marketing site lives here so it can be edited (or swapped for another
 * organisation) without touching components. Brand name and contact details come from config/brand.ts.
 *
 * ⚠ PLACEHOLDER CONTENT: the customer names, testimonials, metrics, settlement times and
 * "trusted by" figure below are illustrative sample copy carried over from the design. Replace
 * them with real, verifiable claims (or remove them) before the site goes public.
 */
import { defaultBrand } from "@/config/brand";

export const nav = {
  links: [
    { label: "Platform", href: "/#platform" },
    { label: "Solutions", href: "/#solutions" },
    { label: "Pricing", href: "/#pricing" },
    { label: "FAQ", href: "/#faq" },
    { label: "Support", href: "/#support" },
  ],
};

export const hero = {
  badge: "Built for modern African & global businesses",
  title: "Everything Your Business Needs. In One Place.",
  description:
    "Run sales, multi-location inventory, instant payments, customer accounts, and daily operations from one calm, reliable workspace—with real-time visibility into every naira and dollar.",
};

export const trustedBy = {
  text: "Trusted by 4,200+ growing merchants across Nigeria, Kenya, Ghana, and South Africa",
  names: ["Kora Apparel", "Zuri Logistics", "Savanna Roasters", "Eko Fresh Market", "Nile Pharmacy"],
};

export type FeatureIcon = "payments" | "inventory" | "treasury" | "receipts" | "customers" | "roles";

export const features = {
  title: "Operational control without spreadsheet sprawl",
  description: "Every sale, transfer, stock movement, and customer record stays automatically reconciled in one system.",
  items: [
    { icon: "payments" as FeatureIcon, title: "Multi-channel payments", body: "Accept NIP bank transfers, cards, mobile money, and in-store POS with instant confirmation and automated settlement." },
    { icon: "inventory" as FeatureIcon, title: "Real-time inventory sync", body: "Track stock levels across warehouses and retail branches with automatic low-stock alerts and supplier purchase orders." },
    { icon: "treasury" as FeatureIcon, title: "Treasury & fast payouts", body: "Hold NGN, USD, KES, and GHS balances, schedule automated vendor payouts, and reconcile bank feeds in minutes." },
    { icon: "receipts" as FeatureIcon, title: "Receipts & tax compliance", body: "Issue branded receipts and invoices with automated reminders and VAT-ready monthly audit exports." },
    { icon: "customers" as FeatureIcon, title: "Customer CRM & credit", body: "See full purchase history, outstanding receivables, and repeat buyer segments to turn one-time shoppers into regulars." },
    { icon: "roles" as FeatureIcon, title: "Role-based team controls", body: "Assign granular permissions for cashiers, warehouse leads, and finance controllers with complete approval audit logs." },
  ],
};

export type Industry = { id: string; tab: string; title: string; body: string; bullets: string[]; metric: { label: string; value: string; unit: string; note: string } };

export const industries: { title: string; description: string; items: Industry[] } = {
  title: "Tailored workflows for your industry",
  description: "Start with pre-configured workflows designed for how your business actually sells and settles.",
  items: [
    {
      id: "retail", tab: "Retail & Commerce",
      title: "Run every branch from one counter system",
      body: "Keep every showroom and branch counter pulling from the same live inventory pool, with instant bank transfer verification at the till.",
      bullets: ["Barcode POS checkout with offline fallback", "Multi-branch stock transfers and shrinkage alerts", "Automated end-of-day register reconciliation"],
      metric: { label: "Average checkout speed", value: "12 sec", unit: "for NIP bank transfers", note: "Cashiers see instant settlement confirmation without waiting for manual screenshots." },
    },
    {
      id: "food", tab: "Food & Hospitality",
      title: "Keep every counter, table and kitchen in sync",
      body: "Track ingredients and menu items per outlet, split bills across payment methods, and see daily sales by shift.",
      bullets: ["Split payments across cash, transfer and card", "Ingredient-level low-stock alerts", "Shift-by-shift sales and cash-up summaries"],
      metric: { label: "Average bill split time", value: "9 sec", unit: "for a 3-way split", note: "Staff close out mixed payments in one screen instead of juggling receipts." },
    },
    {
      id: "wholesale", tab: "Wholesale & B2B",
      title: "Bulk orders, credit terms and warehouse stock in one place",
      body: "Serve repeat buyers on account, reorder from suppliers, and move stock between warehouses without a spreadsheet in sight.",
      bullets: ["Customer credit limits and outstanding balances", "Supplier purchase orders with receiving checks", "Warehouse and branch stock transfers"],
      metric: { label: "Average reorder prep time", value: "4 min", unit: "from alert to purchase order", note: "Low-stock alerts roll straight into a draft purchase order for your supplier." },
    },
    {
      id: "services", tab: "Agencies & Services",
      title: "Bill clients and track payments without the spreadsheet",
      body: "Send itemised invoices, track what each client owes, and see expenses and income side by side.",
      bullets: ["Itemised invoices and receipts", "Retainers and recurring payment tracking", "Expense tracking by client and project"],
      metric: { label: "Average invoice time", value: "2 min", unit: "to create and send", note: "Reuse client details and saved line items to invoice in a few clicks." },
    },
  ],
};

export const testimonials = {
  title: `Operators who run on ${defaultBrand.name}`,
  description: "Hear from finance and operations leads managing high-volume businesses every day.",
  items: [
    { quote: "We replaced three separate tools for POS, inventory, and bank reconciliation. Closing our monthly books now takes two hours instead of four days.", name: "Adaeze Okafor", role: "COO, Kora Apparel (Lagos)" },
    { quote: "Instant transfer verification at our Nairobi and Mombasa counters eliminated fake payment alerts completely. Our cashiers trust every receipt.", name: "Kamau Mwangi", role: "Founder, Savanna Roasters" },
    { quote: "Scheduling supplier payouts in NGN and USD from the same dashboard gave our finance team clarity we never had with legacy banking portals.", name: "Yusuf Bello", role: "VP Finance, Zuri Logistics" },
  ],
};

export type Plan = { id: string; name: string; description: string; monthly: number | null; features: string[]; cta: { label: string; href: string }; popular?: boolean };

export const pricing = {
  title: "Transparent pricing that scales with you",
  description: "Start free for 14 days. No hidden setup fees or long-term lock-in.",
  annualDiscount: 20, // percent
  plans: [
    { id: "starter", name: "Starter", description: "For solo founders and single-store merchants.", monthly: 18000,
      features: ["1 store location & 2 team seats", "Payments, invoicing & receipts", "Up to 500 tracked SKUs"], cta: { label: "Start free trial", href: "/sign-up" } },
    { id: "growth", name: "Growth", description: "For multi-branch teams scaling operations.", monthly: 48000, popular: true,
      features: ["Up to 5 branches & 15 team seats", "Multi-currency wallets (NGN, USD, KES)", "Automated payouts & supplier POs", "Unlimited SKUs & priority support"], cta: { label: "Get Started", href: "/sign-up" } },
    { id: "enterprise", name: "Enterprise", description: "For high-volume groups and custom ERPs.", monthly: null,
      features: ["Unlimited branches, entities & users", "Dedicated treasury & custom API SLAs", "On-site onboarding & account manager"], cta: { label: "Book a Demo", href: "/#support" } },
  ] satisfies Plan[],
};

export const faq = {
  title: "Frequently asked questions",
  description: "Everything you need to know about onboarding, settlements, and security.",
  items: [
    { q: "How quickly do payouts settle to our bank account?", a: "Bank transfer collections settle T+0 or on your configured daily schedule at 08:00 WAT. Card settlements clear on T+1 directly to your verified corporate account." },
    { q: "Can we migrate existing inventory and customer data from spreadsheets?", a: "Yes. Import products and opening stock from a CSV or Excel file during onboarding, or later from the Inventory page. Customer lists can be imported the same way, and our team can help map columns if your spreadsheet is messy." },
    { q: `Does ${defaultBrand.name} work if our store internet drops temporarily?`, a: "Barcode checkout keeps working from your last synced product list during short outages, and sales sync automatically once the connection returns." },
    { q: "How is our financial data protected?", a: "Data is encrypted in transit, passwords are securely hashed, and access is controlled by role and branch permissions. Important actions are recorded in an audit log so you can see who changed what." },
  ],
};

export const contact = {
  title: "Talk with our team",
  description: "Book a 20-minute walkthrough tailored to your business model, or reach our merchant support desk directly.",
  support: { title: "Merchant support", detail: `${defaultBrand.supportEmail} · We reply within one business day` },
  offices: { title: "Regional offices", detail: "Victoria Island, Lagos · Westlands, Nairobi" },
  form: {
    fullName: { label: "Full name", placeholder: "Amaka Okonkwo" },
    email: { label: "Work email", placeholder: "amaka@koraapparel.com" },
    businessInfo: { label: "Business name & monthly volume", placeholder: "Kora Apparel · ₦20M – ₦50M / month" },
    message: { label: "How can we help?", placeholder: "Tell us about your stores, payment channels, or migration timeline." },
    submit: "Request demo",
  },
};

export const footer = {
  tagline: "Unified commerce, payments, inventory, and financial operations for modern businesses.",
  columns: [
    { title: "Product", links: [
      { label: "Overview", href: "/#platform" }, { label: "Payments & POS", href: "/#platform" },
      { label: "Inventory", href: "/#platform" }, { label: "Pricing", href: "/#pricing" } ] },
    { title: "Solutions", links: [
      { label: "Retail & Commerce", href: "/#solutions" }, { label: "Hospitality", href: "/#solutions" },
      { label: "Wholesale & B2B", href: "/#solutions" }, { label: "Agencies", href: "/#solutions" } ] },
    { title: "Company", links: [
      { label: "Support", href: "/#support" }, { label: "Security", href: "/security" },
      { label: "Privacy policy", href: "/privacy" }, { label: "Terms of service", href: "/terms" } ] },
  ],
  status: "All systems operational", // static placeholder: connect to a real status page before launch
};
