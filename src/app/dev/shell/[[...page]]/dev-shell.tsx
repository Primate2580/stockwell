"use client";
import * as React from "react";
import { Download, FileUp, Plus, ArrowLeftRight, ReceiptText, BellRing } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Topbar, TopbarTitle } from "@/components/layout/topbar";
import { BranchSwitcher } from "@/components/layout/branch-switcher";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/ui/stat-card";
import { PageHeader } from "@/components/ui/page-header";
import { SearchInput } from "@/components/ui/search-input";
import { AlertBanner } from "@/components/ui/alert-banner";
import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow, TableShell } from "@/components/ui/table";
import { Pagination } from "@/components/ui/pagination";
import { cn } from "@/lib/utils";
import { formatMoney, toMinor } from "@/lib/money";
import { devBadges, devBranches, devBusiness, devKpis, devProducts } from "@/dev/fixtures";

const money = (n: number) => formatMoney(toMinor(n));

function OverviewPreview() {
  const [branch, setBranch] = React.useState<string | null>(null);
  return (
    <>
      <Topbar
        left={<SearchInput shortcut="⌘K" placeholder="Search orders, products, customers, or receipts..." wrapperClassName="w-[413px]" />}
        right={<><BranchSwitcher branches={devBranches} value={branch} onChange={setBranch} /><Button size="md"><ReceiptText />Open POS</Button></>}
      />
      <main className="space-y-5 p-6">
        <div className="flex items-start justify-between">
          <PageHeader title="Overview" description="Real-time sales, profit, inventory, and branch operations in NGN (₦)." />
          <span className="pt-4 text-xs text-muted-foreground">Dec 4, 2026</span>
        </div>
        <div className="grid grid-cols-4 gap-4">{devKpis.map((k) => <StatCard key={k.label} {...k} />)}</div>
        <div className="grid grid-cols-5 gap-4">
          <StatCard size="sm" label="Total inventory value" value="₦31,640,000" />
          <StatCard size="sm" label="Number of products" value="486 SKUs" />
          <StatCard size="sm" label="Low-stock products" value="12 items" valueTone="warning" valueBadge={{ text: "Reorder" }} />
          <StatCard size="sm" label="Pending orders" value="19 orders" />
          <StatCard size="sm" label="Total customers" value="2,418" />
        </div>
      </main>
    </>
  );
}

function stockState(p: { stock: number; min: number }) {
  if (p.stock === 0) return { label: "Out of stock", tone: "danger" as const, text: "text-danger-fg" };
  if (p.stock < p.min) return { label: "Low stock", tone: "warning" as const, text: "text-warning-fg" };
  return { label: "In stock", tone: "success" as const, text: "text-foreground" };
}

function InventoryPreview() {
  const [page, setPage] = React.useState(1);
  return (
    <>
      <Topbar
        left={<TopbarTitle>Inventory & Stock Control</TopbarTitle>}
        right={<>
          <Button variant="outline"><FileUp />Import CSV</Button>
          <Button variant="outline"><Download />Export Excel</Button>
          <Button variant="outline"><ArrowLeftRight />Transfer stock</Button>
          <Button><Plus />Add product</Button>
        </>}
      />
      <main className="space-y-5 p-6">
        <AlertBanner action={<Button variant="outline" size="sm">Show low & out of stock</Button>}>
          12 products are below minimum stock threshold and 3 products are out of stock across your branches.
        </AlertBanner>
        <div className="grid grid-cols-4 gap-4">
          <StatCard size="md" label="Inventory valuation (cost)" value="₦31,640,000" hint="Retail value: ₦49,820,000" />
          <StatCard size="md" label="Total products" value="486 SKUs" hint="Across 6 active categories" />
          <StatCard size="md" label="Low-stock notifications" value="12 items" valueTone="warning" hint="Below minimum threshold" />
          <StatCard size="md" label="Out-of-stock alerts" value="3 items" valueTone="danger" hint="Immediate restock needed" />
        </div>
        <Tabs defaultValue="catalog">
          <div className="flex items-center justify-between border-b pb-3">
            <TabsList>
              <TabsTrigger value="catalog">Product Catalog</TabsTrigger>
              <TabsTrigger value="history">Stock History (In / Out)</TabsTrigger>
              <TabsTrigger value="transfers">Branch Transfers</TabsTrigger>
            </TabsList>
            <span className="text-xs text-muted-foreground">Branch: All (Victoria Island, Ikeja, Abuja)</span>
          </div>
        </Tabs>
        <Card className="flex items-center gap-3 bg-surface p-3">
          <SearchInput placeholder="Search by product name, SKU, barcode, or supplier..." wrapperClassName="flex-1" className="bg-white" />
          <Select defaultValue="all"><SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All categories</SelectItem><SelectItem value="apparel">Apparel</SelectItem></SelectContent></Select>
          <Select defaultValue="all"><SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All stock states</SelectItem><SelectItem value="low">Low stock</SelectItem></SelectContent></Select>
          <Select defaultValue="default"><SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="default">Sort: Default</SelectItem><SelectItem value="stock">Sort: Stock</SelectItem></SelectContent></Select>
        </Card>
        <TableShell>
          <Table className="min-w-[940px]">
            <TableHeader>
              <TableRow>
                <TableHead>Product & Variants</TableHead><TableHead>SKU / Barcode</TableHead><TableHead>Category & Supplier</TableHead>
                <TableHead className="text-right">Cost / Sell</TableHead><TableHead className="text-right">Margin</TableHead><TableHead className="text-right">Stock / Min</TableHead><TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {devProducts.map((p) => {
                const s = stockState(p);
                const margin = ((p.sell - p.cost) / p.sell) * 100;
                return (
                  <TableRow key={p.id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 shrink-0 rounded-md border bg-muted" aria-hidden />
                        <div><p className="font-display text-[15px] font-semibold leading-tight">{p.name}</p><p className="mt-0.5 whitespace-nowrap text-xs text-muted-foreground">{p.detail}</p></div>
                      </div>
                    </TableCell>
                    <TableCell><p className="font-mono text-[13px]">{p.sku}</p><p className="font-mono text-xs text-muted-foreground">{p.barcode}</p></TableCell>
                    <TableCell><p>{p.category}</p><p className="text-xs text-muted-foreground">{p.supplier}</p></TableCell>
                    <TableCell className="whitespace-nowrap text-right tabular"><p className="font-medium">{money(p.sell)}</p><p className="text-xs text-muted-foreground">Cost: {money(p.cost)}</p></TableCell>
                    <TableCell className="text-right"><span className="tabular text-[13px] font-medium text-success-fg">{margin.toFixed(1)}%</span></TableCell>
                    <TableCell className="text-right tabular"><p className={cn("font-semibold", s.text)}>{p.stock}</p><p className="text-xs text-muted-foreground">Min: {p.min}</p></TableCell>
                    <TableCell><Badge tone={s.tone}>{s.label}</Badge></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <TableFooter><Pagination page={page} pageSize={4} total={486} onPageChange={setPage} noun="products" /></TableFooter>
        </TableShell>
      </main>
    </>
  );
}

function Placeholder({ name }: { name: string }) {
  return (
    <>
      <Topbar left={<TopbarTitle>{name}</TopbarTitle>} />
      <main className="p-6">
        <Card className="p-10 text-center text-sm text-muted-foreground"><BellRing className="mx-auto mb-2 h-5 w-5 text-brand" />“{name}” is built in a later phase.</Card>
      </main>
    </>
  );
}

export function DevShell({ page }: { page: string }) {
  return (
    <AppShell basePath="/dev/shell" business={devBusiness} badges={devBadges}>
      {page === "overview" ? <OverviewPreview /> : page === "inventory" ? <InventoryPreview /> : <Placeholder name={page.charAt(0).toUpperCase() + page.slice(1)} />}
    </AppShell>
  );
}
