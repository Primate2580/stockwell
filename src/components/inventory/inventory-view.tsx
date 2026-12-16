import { AlertBanner } from "@/components/ui/alert-banner";
import { StatCard } from "@/components/ui/stat-card";
import { formatMoney } from "@/lib/money";
import type { InventoryPageData } from "@/server/services/inventory";
import { CatalogToolbar, HistoryToolbar, InventoryTabs, ShowAttentionButton } from "./inventory-filters";
import { CatalogTable, HistoryTable, TransfersTable } from "./inventory-tables";

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en")} ${n === 1 ? one : many}`;

export function InventoryView({ data, timeZone }: { data: InventoryPageData; timeZone: string }) {
  const { kpis, currency, query } = data;
  const money = (m: number) => formatMoney(m, { currency, fractionDigits: 0 });
  const attention = kpis.low + kpis.out;
  const where = data.selectedBranch ? "at this branch" : "across your branches";

  return (
    <main className="space-y-5 p-6">
      {attention > 0 ? (
        <AlertBanner action={<ShowAttentionButton />}>
          {plural(kpis.low, "product is", "products are")} below minimum stock threshold and {plural(kpis.out, "product is", "products are")} out of stock {where}.
        </AlertBanner>
      ) : null}

      <div className="grid grid-cols-4 gap-4">
        <StatCard size="md" label="Inventory valuation (cost)" value={money(kpis.cost)} hint={`Retail value: ${money(kpis.retail)}`} />
        <StatCard size="md" label="Total products" value={plural(kpis.skus, "SKU", "SKUs")} hint={`Across ${plural(kpis.categories, "active category", "active categories")}`} />
        <StatCard size="md" label="Low-stock notifications" value={plural(kpis.low, "item", "items")} valueTone={kpis.low > 0 ? "warning" : "default"} hint="Below minimum threshold" />
        <StatCard size="md" label="Out-of-stock alerts" value={plural(kpis.out, "item", "items")} valueTone={kpis.out > 0 ? "danger" : "default"} hint="Immediate restock needed" />
      </div>

      <InventoryTabs tab={query.tab} branches={data.branches} selectedBranch={data.selectedBranch} />

      {query.tab === "catalog" && data.catalog ? (
        <div className="space-y-4">
          <CatalogToolbar query={query} categories={data.categories} />
          <CatalogTable rows={data.catalog.rows} total={data.catalog.total} query={query} currency={currency} perms={data.perms} />
        </div>
      ) : null}
      {query.tab === "history" && data.history ? (
        <div className="space-y-4"><HistoryToolbar query={query} /><HistoryTable rows={data.history.rows} total={data.history.total} query={query} timeZone={timeZone} /></div>
      ) : null}
      {query.tab === "transfers" && data.transfers ? <TransfersTable rows={data.transfers.rows} total={data.transfers.total} query={query} timeZone={timeZone} /> : null}
    </main>
  );
}
