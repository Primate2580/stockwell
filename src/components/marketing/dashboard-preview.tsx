import { Archive, ClipboardList, LayoutDashboard, ReceiptText, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { defaultBrand } from "@/config/brand";

// Illustrative figures only: this is a picture of the product, not live data.
const sideItems = [
  { label: "Overview", icon: LayoutDashboard, active: true },
  { label: "Point of Sale", icon: ReceiptText },
  { label: "Inventory", icon: Archive },
  { label: "Orders", icon: ClipboardList },
  { label: "Customers", icon: Users },
];
const kpis = [
  { label: "Total sales", tag: "+14.2%", value: "₦48,920,400" },
  { label: "Today's revenue", tag: "84 orders", value: "₦2,485,200" },
  { label: "Orders completed", tag: "98.4%", value: "1,842" },
];

/** Static, non-interactive mock-up of the Overview screen shown under the hero. */
export function DashboardPreview() {
  return (
    <div className="overflow-hidden rounded-2xl border bg-surface shadow-pop" role="img" aria-label={`Preview of the ${defaultBrand.name} overview dashboard`}>
      <div className="relative flex h-10 items-center justify-between border-b bg-surface px-4">
        <div className="flex gap-1.5">{[0, 1, 2].map((i) => <span key={i} className="h-2.5 w-2.5 rounded-full bg-[#cbd5e1]" />)}</div>
        <span className="absolute left-1/2 -translate-x-1/2 font-mono text-[11px] text-subtle">app.{defaultBrand.domain}/overview</span>
        <span className="text-[11px] font-semibold text-brand">Live workspace</span>
      </div>
      <div className="grid grid-cols-[259px_1fr] gap-5 p-6">
        <aside className="rounded-xl border bg-white p-2.5">
          <ul className="space-y-1">
            {sideItems.map(({ label, icon: Icon, active }) => (
              <li key={label} className={cn("flex h-8 items-center gap-2.5 rounded-lg px-3 text-[11.5px] font-medium", active ? "bg-brand-100 text-foreground" : "text-muted-foreground")}>
                <Icon className={cn("h-3.5 w-3.5", active && "text-brand")} aria-hidden /> {label}
              </li>
            ))}
          </ul>
        </aside>
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            {kpis.map((k) => (
              <div key={k.label} className="rounded-xl border bg-white px-4 py-3.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">{k.label}</span><span className="font-semibold text-brand">{k.tag}</span>
                </div>
                <p className="tabular mt-2.5 font-display text-[22px] font-medium leading-6 tracking-tight">{k.value}</p>
              </div>
            ))}
          </div>
          <div className="rounded-xl border bg-white px-4 pb-3 pt-3.5">
            <div className="flex items-center justify-between">
              <p className="font-display text-sm font-semibold">Sales & profit</p>
              <span className="text-[11px] text-muted-foreground">Last 30 days</span>
            </div>
            <svg viewBox="0 0 640 128" preserveAspectRatio="none" className="mt-2.5 h-[138px] w-full" aria-hidden>
              <defs>
                <linearGradient id="preview-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--brand-600)" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="var(--brand-600)" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[18, 54, 90].map((y) => <line key={y} x1="0" x2="640" y1={y} y2={y} stroke="var(--border)" strokeDasharray="3 4" />)}
              <path d="M8 100 C 60 99 100 84 150 86 S 235 96 290 77 S 380 53 450 55 S 540 56 575 38 S 615 22 632 19 L 632 128 L 8 128 Z" fill="url(#preview-fill)" />
              <path d="M8 100 C 60 99 100 84 150 86 S 235 96 290 77 S 380 53 450 55 S 540 56 575 38 S 615 22 632 19" fill="none" stroke="var(--brand-600)" strokeWidth="2.2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
